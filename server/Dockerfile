# Dockerfile -- the site's image: the same pinned python:3.12-slim as before plus the WebAuthn library of the accounts
# (server/accounts.py). The server's code is not in the image: compose binds ./server read-only, as before.
#
#   build (on the shared host only with these limits; the classic builder takes them):
#     DOCKER_BUILDKIT=0 docker build --cpu-period=100000 --cpu-quota=100000 --cpu-shares=128 --memory=1g \
#       --cgroup-parent=socom-heavy.slice -t bollwerk-web:1 -f server/Dockerfile server
#   use: docker-compose.yml, service web:  image: bollwerk-web:1  +  pull_policy: never
FROM python:3.12-slim@sha256:f77ac9e44ae96ef2c90b8053ea08c31f8be030f824196b0ae4db6d462c84e51f
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --disable-pip-version-check --require-hashes --only-binary=:all: --no-deps -r /tmp/requirements.txt \
 && rm /tmp/requirements.txt \
 && python -c "import webauthn, cryptography; print('webauthn', webauthn.__version__, 'cryptography', cryptography.__version__)"
