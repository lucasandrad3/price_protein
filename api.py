from decimal import Decimal
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator

from calc_protein import Protein, ProteinList

import os
from dotenv import load_dotenv
import psycopg
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row


load_dotenv()
database_url = os.environ["DATABASE_URL"]


app = FastAPI(
    title="Preço da proteína",
    description="Calcula quanto custa cada grama de proteína de um produto.",
    version="1.0.0",
)
protein_list = ProteinList()


class ProteinPriceRequest(BaseModel):
    sample_weight: float = Field(..., gt=0, description="Peso da amostra, em gramas")
    sample_weight_protein: float = Field(
        ..., gt=0, description="Proteína presente na amostra, em gramas"
    )
    total_weight: float = Field(..., gt=0, description="Peso total do produto, em gramas")
    price_total: float = Field(..., gt=0, description="Preço total do produto, em reais")
    name_protein: str = Field(..., description="Nome do produto")

    @model_validator(mode="after")
    def check_weights(self):
        if self.sample_weight > self.total_weight:
            raise ValueError("O peso da amostra não pode ser maior que o peso total.")
        return self



@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/protein/list")
def protein_list_get():
    with psycopg.connect(database_url, row_factory=dict_row) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    name_protein,
                    sample_weight,
                    sample_weight_protein,
                    total_weight,
                    price_total,
                    price_per_gram
                FROM proteins
                """
            )
            rows = [
                {
                    key: float(value) if isinstance(value, Decimal) else value
                    for key, value in row.items()
                }
                for row in cursor.fetchall()
            ]
            return sorted(rows, key=lambda x: x["price_per_gram"])


@app.post("/protein/price")
def protein_price(body: ProteinPriceRequest):
    try:
        protein = Protein(
            body.sample_weight,
            body.sample_weight_protein,
            body.total_weight,
            body.price_total,
            body.name_protein,
        )

        price_per_gram = protein.price_per_gram
        
        with psycopg.connect(database_url) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO proteins (
                        name_protein, sample_weight, sample_weight_protein, total_weight, price_total, price_per_gram
                    )
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        protein.name_protein,
                        protein.sample_weight,
                        protein.sample_weight_protein,
                        protein.total_weight,
                        protein.price_total,
                        price_per_gram,
                    ),
                )

        return {
            "name_protein": protein.name_protein,
            "sample_weight": protein.sample_weight,
            "sample_weight_protein": protein.sample_weight_protein,
            "total_weight": protein.total_weight,
            "price_total": protein.price_total,
            "price_per_gram": price_per_gram,
        }
    except UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Já existe uma proteína com esse nome.",
        )
    except ZeroDivisionError:
        raise HTTPException(status_code=400, detail="Não foi possível calcular o preço.")

@app.put("/protein/{name_protein}")
def protein_put(body: ProteinPriceRequest):
    try:
        protein = Protein(
            body.sample_weight,
            body.sample_weight_protein,
            body.total_weight,
            body.price_total,
            body.name_protein,
        )
        price_per_gram = protein.price_per_gram
        updated = 0
        with psycopg.connect(database_url) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE proteins
                    SET name_protein = %s,
                        sample_weight = %s,
                        sample_weight_protein = %s,
                        total_weight = %s,
                        price_total = %s,
                        price_per_gram = %s
                    WHERE name_protein = %s
                    """,
                    (
                        protein.name_protein,
                        protein.sample_weight,
                        protein.sample_weight_protein,
                        protein.total_weight,
                        protein.price_total,
                        price_per_gram,
                        protein.name_protein,
                    ),
                )
                updated = cursor.rowcount
        if updated == 0:
            raise HTTPException(status_code=404, detail="Proteína não encontrada.")
        return {
            "name_protein": protein.name_protein,
            "sample_weight": protein.sample_weight,
            "sample_weight_protein": protein.sample_weight_protein,
            "total_weight": protein.total_weight,
            "price_total": protein.price_total,
            "price_per_gram": price_per_gram,
        }
    except UniqueViolation:
        raise HTTPException(status_code=409, detail="Já existe uma proteína com esse nome.")
    except ZeroDivisionError:
        raise HTTPException(status_code=400, detail="Não foi possível calcular o preço.")

@app.delete("/protein/{name_protein}", status_code=204)
def protein_delete(name_protein: str):
    deleted = 0
    with psycopg.connect(database_url) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    "DELETE FROM proteins WHERE name_protein = %s",
                    (name_protein,),
                )
                deleted = cursor.rowcount
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Proteína não encontrada.")

WEB_DIR = Path(__file__).resolve().parent / "web"


@app.get("/", include_in_schema=False)
def interface():
    return FileResponse(WEB_DIR / "index.html")


app.mount("/web", StaticFiles(directory=WEB_DIR), name="web")



