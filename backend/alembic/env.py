import asyncio
import sys

from pathlib import Path
from logging.config import fileConfig

from alembic import context

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine


# ==========================================
# 1. Backend Python path
# ==========================================

BACKEND_DIR = Path(__file__).resolve().parents[1]

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


# ==========================================
# 2. Application imports
# ==========================================

from app.core.config import settings
from app.db.base import Base
from app.models import Application  # noqa: F401


# ==========================================
# 3. Alembic configuration
# ==========================================

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)


# SQLAlchemy metadata
target_metadata = Base.metadata


# ==========================================
# 4. Protect unmanaged database tables
# ==========================================

def include_name(name, type_, parent_names):

    if type_ == "schema":
        return name in (None, "public")

    if type_ == "table":
        return name in target_metadata.tables

    return True


# ==========================================
# 5. Offline migrations
# ==========================================

def run_migrations_offline() -> None:

    url = settings.database_url.render_as_string(
        hide_password=True
    )

    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={
            "paramstyle": "named"
        },
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


# ==========================================
# 6. Synchronous migration runner
# ==========================================

def do_run_migrations(connection: Connection) -> None:

    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        include_name=include_name,
        include_schemas=False,
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


# ==========================================
# 7. Asynchronous Supabase migration
# ==========================================

async def run_async_migrations() -> None:

    connectable = create_async_engine(
        settings.database_url,
        poolclass=pool.NullPool,
        connect_args={
            "ssl": "require"
        },
    )

    try:

        async with connectable.connect() as connection:

            await connection.run_sync(
                do_run_migrations
            )

    finally:

        await connectable.dispose()


# ==========================================
# 8. Online migration runner
# ==========================================

def run_migrations_online() -> None:

    asyncio.run(
        run_async_migrations()
    )


# ==========================================
# 9. Migration entry point
# ==========================================

if context.is_offline_mode():

    run_migrations_offline()

else:

    run_migrations_online()