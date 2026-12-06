import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from qimen import api, auth

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OWNER = "husunwayinc@gmail.com"
SECRET = "s" * 40
TENANT = "72f988bf-86f1-41af-91ab-2d7cd011db47"  # 某个工作租户

CLAIMS = {
    "google": {"iss": "https://accounts.google.com", "aud": "g-cid", "email": OWNER, "email_verified": True},
    "apple": {"iss": "https://appleid.apple.com", "aud": "com.example.qimen", "email": OWNER, "email_verified": "true"},
    "microsoft": {
        "iss": f"https://login.microsoftonline.com/{auth.MS_CONSUMER_TENANT}/v2.0",
        "tid": auth.MS_CONSUMER_TENANT, "aud": "ms-cid", "email": OWNER,
    },
}


def id_token(provider, key=KEY, **override):
    now = int(time.time())
    claims = {"sub": "123", "iat": now, "exp": now + 600} | CLAIMS[provider] | override
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, key, algorithm="RS256")


def session_cookie(user, secret=SECRET, **override):
    now = int(time.time())
    claims = {"iss": "qimen", "sub": user.email, "provider": user.provider, "iat": now, "exp": now + 3600} | override
    return jwt.encode(claims, secret, algorithm="HS256")


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "g-cid")
    monkeypatch.setenv("APPLE_CLIENT_ID", "com.example.qimen")
    monkeypatch.setenv("MICROSOFT_CLIENT_ID", "ms-cid")
    monkeypatch.setenv("SESSION_SECRET", SECRET)
    for name in ("ALLOWED_EMAILS", "VERCEL"):
        monkeypatch.delenv(name, raising=False)
    # 不联网：三家公钥都换成本地生成的 KEY
    monkeypatch.setattr(auth, "signing_key", lambda provider, token: KEY.public_key())


@pytest.fixture
def client():
    return TestClient(api.app, base_url="https://testserver")


def sign_in(client, provider, token):
    return client.post("/api/auth/session", json={"provider": provider, "id_token": token})


@pytest.mark.parametrize("provider", ["google", "apple", "microsoft"])
def test_each_provider_signs_in_and_out(client, provider):
    res = sign_in(client, provider, id_token(provider))
    assert res.status_code == 200 and res.json() == {"email": OWNER, "provider": provider}
    cookie = res.headers["set-cookie"]
    for part in ("HttpOnly", "Secure", "SameSite=lax", "Path=/api", "Max-Age=2592000"):
        assert part in cookie
    assert client.get("/api/auth/me").json() == {"user": {"email": OWNER, "provider": provider}}
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").json() == {"user": None}


@pytest.mark.parametrize("provider, override, status", [
    ("google", {"aud": "someone-else"}, 401),
    ("google", {"iss": "https://evil.example"}, 401),
    ("google", {"exp": int(time.time()) - 3600}, 401),
    ("google", {"email_verified": False}, 403),
    ("google", {"email": "stranger@gmail.com"}, 403),
    ("google", {"email": None}, 403),
    ("apple", {"email_verified": "false"}, 403),
    ("apple", {"iss": "https://accounts.google.com"}, 401),
    # 工作、学校账号：邮箱可由租户管理员随意设置，没有 xms_edov 不认
    ("microsoft", {"iss": f"https://login.microsoftonline.com/{TENANT}/v2.0", "tid": TENANT}, 403),
    # 签发方里的租户必须与 tid 一致
    ("microsoft", {"iss": f"https://login.microsoftonline.com/{TENANT}/v2.0"}, 401),
    ("microsoft", {"iss": "https://sts.windows.net/x/"}, 401),
])
def test_rejected_tokens(client, provider, override, status):
    res = sign_in(client, provider, id_token(provider, **override))
    assert res.status_code == status
    assert "set-cookie" not in res.headers


def test_work_account_with_verified_domain(client):
    token = id_token("microsoft", iss=f"https://login.microsoftonline.com/{TENANT}/v2.0", tid=TENANT, xms_edov=True)
    assert sign_in(client, "microsoft", token).status_code == 200


def test_signature_must_match(client):
    assert sign_in(client, "google", id_token("google", key=OTHER_KEY)).status_code == 401
    assert sign_in(client, "google", "not-a-jwt" * 5).status_code == 401


def test_unconfigured_provider_and_bad_input(client, monkeypatch):
    monkeypatch.delenv("APPLE_CLIENT_ID")
    assert sign_in(client, "apple", id_token("apple")).status_code == 400
    assert sign_in(client, "facebook", id_token("google")).status_code == 422
    assert client.get("/api/auth/config").json()["providers"] == {"google": "g-cid", "microsoft": "ms-cid"}


def test_case_insensitive_allow_list(client, monkeypatch):
    monkeypatch.setenv("ALLOWED_EMAILS", "a@x.com, B@X.com")
    assert sign_in(client, "google", id_token("google", email="b@x.COM")).status_code == 200
    assert sign_in(client, "google", id_token("google", email="c@x.com")).status_code == 403
    assert sign_in(client, "google", id_token("google")).status_code == 200  # 管理员总能登录


def test_session_cookie_checks(client, monkeypatch):
    user = auth.User(OWNER, "apple")
    def me(cookie):
        client.cookies.set(auth.COOKIE, cookie, domain="testserver.local", path="/api")
        return client.get("/api/auth/me").json()["user"]

    assert me(session_cookie(user)) == {"email": OWNER, "provider": "apple"}
    assert me(session_cookie(user, secret="x" * 40)) is None  # 伪造
    assert me(session_cookie(user, exp=int(time.time()) - 1)) is None  # 过期
    assert me(session_cookie(user, iss="other")) is None
    assert me(session_cookie(user, provider="facebook")) is None
    # 从允许名单删掉即失效（管理员除外）
    member = auth.User("member@x.com", "google")
    monkeypatch.setenv("ALLOWED_EMAILS", "member@x.com")
    assert me(session_cookie(member))["email"] == "member@x.com"
    monkeypatch.setenv("ALLOWED_EMAILS", "someone@else.com")
    assert me(session_cookie(member)) is None
    assert me(session_cookie(user)) is not None


def test_session_secret_required_on_vercel(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("SESSION_SECRET", "short")
    assert sign_in(client, "google", id_token("google")).status_code == 503


def test_jwks_outage_is_503(client, monkeypatch):
    def down(provider, token):
        raise jwt.PyJWKClientConnectionError("offline")

    monkeypatch.setattr(auth, "signing_key", down)
    assert sign_in(client, "google", id_token("google")).status_code == 503


def test_no_provider_means_open_locally_closed_on_vercel(monkeypatch):
    for name in ("GOOGLE_CLIENT_ID", "APPLE_CLIENT_ID", "MICROSOFT_CLIENT_ID"):
        monkeypatch.delenv(name)
    assert auth.login_required() is False
    assert TestClient(api.app).get("/api/auth/config").json()["providers"] == {}
    monkeypatch.setenv("VERCEL", "1")
    with pytest.raises(auth.HTTPException):
        auth.login_required()


@pytest.mark.parametrize("path", ["/api/yinpan", "/api/yinpan/remedies", "/api/yangpan"])
def test_whole_site_requires_login(client, path):
    url = f"{path}?time=2025-02-08T09:09&longitude=116.4"
    assert client.get(url).status_code == 401
    client.cookies.set(auth.COOKIE, session_cookie(auth.User(OWNER, "google")), domain="testserver.local", path="/api")
    assert client.get(url).status_code == 200
    # 配置/登录接口本身不用登录
    client.cookies.clear()
    assert client.get("/api/auth/config").status_code == 200
    assert client.get("/api/auth/me").status_code == 200
