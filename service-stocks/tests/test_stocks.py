import sys
import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Allow importing main from the parent folder
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app, Base, get_db, StockItem

# Setup temporary in-memory SQLite database for unit testing
SQLALCHEMY_TEST_URL = "sqlite://"
engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


@pytest.fixture(autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    db.add_all([
        StockItem(product_id=1, product_name="Clavier", quantity=10),
        StockItem(product_id=2, product_name="Souris", quantity=2),
    ])
    db.commit()
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_get_stocks():
    res = client.get("/stocks")
    assert res.status_code == 200
    assert res.json() == {"1": 10, "2": 2}


def test_reserve_stock_success():
    res = client.post("/stocks/1/reserve", json={"quantity": 3, "order_id": 101})
    assert res.status_code == 200
    assert res.json() == {"product_id": 1, "remaining": 7}


def test_reserve_stock_insufficient_returns_409():
    res = client.post("/stocks/2/reserve", json={"quantity": 5, "order_id": 102})
    assert res.status_code == 409
    assert res.json()["detail"] == "Stock insuffisant"


def test_reserve_unknown_product_returns_404():
    res = client.post("/stocks/99/reserve", json={"quantity": 1, "order_id": 103})
    assert res.status_code == 404


def test_release_stock_success():
    res = client.post("/stocks/2/release", json={"quantity": 4, "order_id": 102})
    assert res.status_code == 200
    assert res.json() == {"product_id": 2, "remaining": 6}