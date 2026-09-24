import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, community, learning, me, placement, practice
from app.core.config import get_settings
from app.db.seed import init_db
from app.llm import get_llm

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title=f"{s.app_name} API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

    @app.get("/health", tags=["meta"])
    def health():
        llm = get_llm()
        return {"status": "ok", "llm_provider": llm.name, "generate_model": llm.model_for("generate"), "vector_backend": s.vector_backend}

    for r in (auth.router, me.router, placement.router, learning.router, practice.router, community.router):
        app.include_router(r, prefix=s.api_prefix)
    return app


app = create_app()
