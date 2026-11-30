FROM python:3.12-alpine
WORKDIR /app
COPY server.py /app/server.py
VOLUME /data
EXPOSE 8787
CMD ["python3", "-u", "/app/server.py", "--port", "8787", "--data", "/data"]
