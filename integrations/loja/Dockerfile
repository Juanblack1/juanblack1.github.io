FROM python:3.12-alpine
WORKDIR /app
COPY integrations/loja/server.py integrations/loja/merchant.py /app/
COPY loja/catalogo.json /app/catalogo.json
ENV CATALOG=/app/catalogo.json PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER 65532:65532
EXPOSE 8080
CMD ["python", "/app/server.py"]
