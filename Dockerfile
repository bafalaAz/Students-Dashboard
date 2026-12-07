FROM python:3.12-slim

WORKDIR /app
COPY backend ./backend
COPY static ./static
COPY README.md ./README.md

ENV HOST=0.0.0.0
ENV PORT=8765
ENV LUMINA_DATA_DIR=/app/data

EXPOSE 8765
HEALTHCHECK --interval=30s --timeout=3s CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:' + __import__('os').environ.get('PORT', '8765') + '/health')" || exit 1

CMD ["python3", "backend/server.py"]
