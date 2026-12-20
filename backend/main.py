import os
from datetime import datetime, date
from decimal import Decimal
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
import secrets
from sqlalchemy import func
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
# SALE SCHEMAS

class SaleItemCreate(BaseModel):
    medicine_id: int
    quantity: int = Field(gt=0)


class SaleCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=150)
    items: list[SaleItemCreate] = Field(min_length=1)
    cash_received: Decimal = Field(ge=0)


class SaleItemResponse(BaseModel):
    medicine_id: int
    medicine_name: str
    quantity: int
    unit_price: Decimal
    line_total: Decimal
    remaining_stock: int


class SaleResponse(BaseModel):
    id: int
    invoice_number: str
    customer_name: str
    subtotal: Decimal
    discount: Decimal
    total: Decimal
    cash_received: Decimal
    change: Decimal
    items: list[SaleItemResponse]
    created_at: datetime

from sqlalchemy import (
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    create_engine,
    select,
    text,
)
from sqlalchemy.engine import URL
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    Session,
    mapped_column,
    sessionmaker,
)

load_dotenv()

database_url = URL.create(
    drivername="postgresql+psycopg2",
    username=os.getenv("DB_USER"),
    password=os.getenv("DB_PASSWORD"),
    host=os.getenv("DB_HOST"),
    port=int(os.getenv("DB_PORT", "5432")),
    database=os.getenv("DB_NAME"),
)

engine = create_engine(database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


# 1. Categories Table
class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


# 2. Medicines Table
class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    barcode: Mapped[str | None] = mapped_column(
        String(100), unique=True, nullable=True
    )
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id"), nullable=True
    )
    purchase_price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    sale_price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0)
    expiry_date: Mapped[date | None] = mapped_column(Date, nullable=True)


# 3. Users Table
class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    username: Mapped[str] = mapped_column(
        String(100), unique=True, nullable=False
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), default="salesman")
    is_active: Mapped[bool] = mapped_column(default=True)


# 4. Sales Table
class Sale(Base):
    __tablename__ = "sales"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    invoice_number: Mapped[str] = mapped_column(
        String(100), unique=True, nullable=False
    )
    customer_name: Mapped[str | None] = mapped_column(
        String(150), nullable=True
    )
    subtotal: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    discount: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    total: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    payment_method: Mapped[str] = mapped_column(
        String(50), default="cash"
    )
    cashier_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )


# 5. Sale Items Table
class SaleItem(Base):
    __tablename__ = "sale_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sale_id: Mapped[int] = mapped_column(
        ForeignKey("sales.id", ondelete="CASCADE"), nullable=False
    )
    medicine_id: Mapped[int] = mapped_column(
        ForeignKey("medicines.id"), nullable=False
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    line_total: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )


app = FastAPI(title="Pensor 5.1 API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Pydantic Schemas
class CategoryCreate(BaseModel):
    name: str
    description: str | None = None


class CategoryResponse(BaseModel):
    id: int
    name: str
    description: str | None

    model_config = ConfigDict(from_attributes=True)


class MedicineCreate(BaseModel):
    name: str
    barcode: str | None = None
    category_id: int | None = None
    purchase_price: Decimal = Field(ge=0)
    sale_price: Decimal = Field(ge=0)
    stock_quantity: int = Field(default=0, ge=0)
    expiry_date: date | None = None


class MedicineResponse(MedicineCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)


class MedicineUpdate(BaseModel):
    name: str | None = None
    barcode: str | None = None
    category_id: int | None = None
    purchase_price: Decimal | None = Field(default=None, ge=0)
    sale_price: Decimal | None = Field(default=None, ge=0)
    stock_quantity: int | None = Field(default=None, ge=0)
    expiry_date: date | None = None


# HEALTH & DB CHECK APIs
@app.get("/")
def home():
    return {"message": "Pensor 5.1 Backend Running"}


@app.get("/db-check")
def database_check():
    with engine.connect() as connection:
        result = connection.execute(text("SELECT current_database()"))
        return {
            "database": result.scalar(),
            "status": "Connected Successfully",
        }


@app.get("/tables-check")
def tables_check():
    return {
        "tables": list(Base.metadata.tables.keys()),
        "status": "Tables Created Successfully",
    }


# CATEGORY APIs
@app.post("/categories/", response_model=CategoryResponse)
def add_category(data: CategoryCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Category).where(Category.name == data.name))
    if existing:
        raise HTTPException(400, "Category already exists")

    category = Category(**data.model_dump())
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@app.get("/categories/", response_model=list[CategoryResponse])
def get_categories(db: Session = Depends(get_db)):
    return db.scalars(select(Category)).all()


# MEDICINE APIs
@app.post("/medicines/", response_model=MedicineResponse)
def add_medicine(data: MedicineCreate, db: Session = Depends(get_db)):
    if data.category_id is not None:
        category = db.get(Category, data.category_id)
        if not category:
            raise HTTPException(404, "Category not found")

    medicine = Medicine(**data.model_dump())
    db.add(medicine)
    db.commit()
    db.refresh(medicine)
    return medicine


@app.get("/medicines/", response_model=list[MedicineResponse])
def get_medicines(
    search: str | None = None,
    db: Session = Depends(get_db),
):
    query = select(Medicine)
    if search:
        query = query.where(Medicine.name.ilike(f"%{search}%"))
    return db.scalars(query).all()


@app.put("/medicines/{medicine_id}", response_model=MedicineResponse)
def update_medicine(
    medicine_id: int,
    data: MedicineUpdate,
    db: Session = Depends(get_db),
):
    medicine = db.get(Medicine, medicine_id)
    if not medicine:
        raise HTTPException(404, "Medicine not found")

    if data.category_id is not None:
        if not db.get(Category, data.category_id):
            raise HTTPException(404, "Category not found")

    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(medicine, key, value)

    db.commit()
    db.refresh(medicine)
    return medicine


@app.delete("/medicines/{medicine_id}")
def delete_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
):
    medicine = db.get(Medicine, medicine_id)
    if not medicine:
        raise HTTPException(404, "Medicine not found")

    db.delete(medicine)
    db.commit()
    return {"message": "Medicine deleted successfully"}
# SALES APIs

@app.post("/sales/", response_model=SaleResponse)
def complete_sale(
    data: SaleCreate,
    db: Session = Depends(get_db),
):
    try:
        customer_name = data.customer_name.strip()

        if not customer_name:
            raise HTTPException(400, "Customer name required")

        # Duplicate medicine IDs ko combine karein
        quantities = {}

        for item in data.items:
            quantities[item.medicine_id] = (
                quantities.get(item.medicine_id, 0) + item.quantity
            )

        subtotal = Decimal("0.00")
        sale_items = []
        updated_stocks = []

        # Transaction start: medicines ko lock karein
        for medicine_id, quantity in quantities.items():

            medicine = db.scalar(
                select(Medicine)
                .where(Medicine.id == medicine_id)
                .with_for_update()
            )

            if not medicine:
                raise HTTPException(
                    404,
                    f"Medicine ID {medicine_id} not found"
                )

            if medicine.stock_quantity < quantity:
                raise HTTPException(
                    400,
                    f"Insufficient stock for {medicine.name}. "
                    f"Available: {medicine.stock_quantity}"
                )

            line_total = (
                Decimal(str(medicine.sale_price)) * quantity
            ).quantize(Decimal("0.01"))

            subtotal += line_total

            sale_items.append({
                "medicine": medicine,
                "quantity": quantity,
                "unit_price": Decimal(str(medicine.sale_price)),
                "line_total": line_total,
            })

        # 5% discount
        discount = (subtotal * Decimal("0.05")).quantize(
            Decimal("0.01")
        )

        total = subtotal - discount

        if data.cash_received < total:
            raise HTTPException(
                400,
                f"Insufficient cash. Required: {total}"
            )

        change = data.cash_received - total

        # Sale record
        sale = Sale(
            invoice_number=f"PENSOR-{secrets.token_hex(6).upper()}",
            customer_name=customer_name,
            subtotal=subtotal,
            discount=discount,
            total=total,
            payment_method="cash",
        )

        db.add(sale)
        db.flush()

        # Sale items save + stock decrease
        for item in sale_items:

            medicine = item["medicine"]
            quantity = item["quantity"]

            medicine.stock_quantity -= quantity

            sale_item = SaleItem(
                sale_id=sale.id,
                medicine_id=medicine.id,
                quantity=quantity,
                unit_price=item["unit_price"],
                line_total=item["line_total"],
            )

            db.add(sale_item)

            updated_stocks.append({
                "medicine_id": medicine.id,
                "medicine_name": medicine.name,
                "quantity": quantity,
                "unit_price": item["unit_price"],
                "line_total": item["line_total"],
                "remaining_stock": medicine.stock_quantity,
            })

        db.commit()
        db.refresh(sale)

        return {
            "id": sale.id,
            "invoice_number": sale.invoice_number,
            "customer_name": sale.customer_name,
            "subtotal": subtotal,
            "discount": discount,
            "total": total,
            "cash_received": data.cash_received,
            "change": change,
            "items": updated_stocks,
            "created_at": sale.created_at,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as error:
        db.rollback()
        raise HTTPException(
            500,
            f"Sale failed: {str(error)}"
        )


@app.get("/sales/")
def get_sales(db: Session = Depends(get_db)):

    sales = db.scalars(
        select(Sale).order_by(Sale.created_at.desc())
    ).all()

    result = []

    for sale in sales:

        items = db.scalars(
            select(SaleItem).where(
                SaleItem.sale_id == sale.id
            )
        ).all()

        sale_items = []

        for item in items:
            medicine = db.get(Medicine, item.medicine_id)

            sale_items.append({
                "medicine_id": item.medicine_id,
                "medicine_name": medicine.name if medicine else "Deleted Medicine",
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "line_total": item.line_total,
            })

        result.append({
            "id": sale.id,
            "invoice_number": sale.invoice_number,
            "customer_name": sale.customer_name,
            "subtotal": sale.subtotal,
            "discount": sale.discount,
            "total": sale.total,
            "payment_method": sale.payment_method,
            "created_at": sale.created_at,
            "items": sale_items,
        })

    return result