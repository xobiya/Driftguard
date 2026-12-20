FROM python:3.12-slim
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY driftguard_ml ./driftguard_ml

EXPOSE 8000
CMD ["uvicorn", "driftguard_ml.main:app", "--host", "0.0.0.0", "--port", "8000"]
