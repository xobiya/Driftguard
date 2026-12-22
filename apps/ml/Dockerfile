FROM python:3.12-slim
WORKDIR /app

ENV PIP_DEFAULT_TIMEOUT=180 PIP_DISABLE_PIP_VERSION_CHECK=1
COPY requirements.txt .
RUN pip install --no-cache-dir --default-timeout=180 --retries 10 -r requirements.txt

COPY driftguard_ml ./driftguard_ml

EXPOSE 8000
CMD ["uvicorn", "driftguard_ml.main:app", "--host", "0.0.0.0", "--port", "8000"]
