FROM python:3.12-slim
LABEL org.opencontainers.image.source=https://github.com/travisboettcher/packrat-trail
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY trail trail
COPY static static
# The volume takes this directory's owner on first use, so nobody can write to it.
RUN mkdir /data && chown nobody /data
USER nobody
EXPOSE 8000
CMD ["uvicorn", "trail.main:from_env", "--factory", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
