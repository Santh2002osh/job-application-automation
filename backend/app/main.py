from fastapi import FastAPI

app = FastAPI(
    title="Job Application Autopilot API",
    description="Backend services for Job Application Autopilot",
    version="1.0.0"
)


@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "Job Application Autopilot API",
        "status": "running"
    }


@app.get("/api/v1/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "service": "job-application-autopilot",
        "version": "1.0.0"
    }