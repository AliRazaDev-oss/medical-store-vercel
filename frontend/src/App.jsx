import { useState, useEffect, useCallback } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";
const SALESMAN_NAME = "Flash";

const STORAGE_USER_KEY = "pensor_5_1_user";
const STORAGE_PAGE_KEY = "pensor_5_1_page";

const emptyForm = { 
  name: "",
  category: "",
  purchasePrice: "",
  salePrice: "",
  stock: "",
  image: "",
  barcode: "",
  expiryDate: "",
};

const getErrorMessage = async (response) => {
  try {
    const data = await response.json();

    if (Array.isArray(data.detail)) {
      return data.detail.map((e) => e.msg).join(", ");
    }

    return data.detail || data.message || "Request failed.";
  } catch {
    return "Server se response receive nahi hua.";
  }
};

function App() {
  const [theme, setTheme] = useState("black");
  const [role, setRole] = useState("admin");

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [page, setPage] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_PAGE_KEY) || "Dashboard";
    } catch {
      return "Dashboard";
    }
  });

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [posSearch, setPosSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState("");
  const [cash, setCash] = useState("");
  const [sales, setSales] = useState([]);
  const [completedSale, setCompletedSale] = useState(null);
  const [isCompletingSale, setIsCompletingSale] = useState(false);

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_USER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PAGE_KEY, page);
    } catch {
      // ignore storage errors
    }
  }, [page]);

  const loadData = useCallback(async () => {
    try {
      const [medicineResponse, categoryResponse] = await Promise.all([
        fetch(`${API_URL}/medicines/`),
        fetch(`${API_URL}/categories/`),
      ]);

      if (!medicineResponse.ok || !categoryResponse.ok) {
        throw new Error("Database data load nahi hua.");
      }

      const medicineData = await medicineResponse.json();
      const categoryData = await categoryResponse.json();

      setCategories(categoryData);

      const formattedMedicines = medicineData.map((m) => ({
        id: m.id,
        name: m.name,
        category:
          categoryData.find((c) => c.id === m.category_id)?.name || "General",
        categoryId: m.category_id,
        purchasePrice: Number(m.purchase_price),
        salePrice: Number(m.sale_price),
        stock: Number(m.stock_quantity),
        expiryDate: m.expiry_date,
        barcode: m.barcode,
        image: "",
      }));

      setMedicines(formattedMedicines);
    } catch (error) {
      console.error("Database Error:", error);
      alert("Backend se connection nahi ho saka.");
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const login = (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      alert("Username aur password required hain.");
      return;
    }

    const nextPage = role === "admin" ? "Dashboard" : "POS";
    setUser({ name: SALESMAN_NAME, role });
    setPage(nextPage);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_PAGE_KEY);
    setUser(null);
    setUsername("");
    setPassword("");
    setCart([]);
    setCustomer("");
    setCash("");
    setSearch("");
    setPosSearch("");
    setCompletedSale(null);
    setPage("Dashboard");
  };

  // THEME (10 Themes - Includes 2 Bright Light Themes)
  const changeTheme = () => {
    const themes = [
      "black",
      "pink",
      "purple",
      "blue",
      "green",
      "golden-modern",
      "ancient-egypt",
      "ancient-turkish",
      "mint-light",
      "sky-light",
    ];

    const currentIndex = themes.indexOf(theme);
    const nextIndex =
      currentIndex === -1 ? 0 : (currentIndex + 1) % themes.length;

    setTheme(themes[nextIndex]);
  };

  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size 5 MB se kam honi chahiye.");
      return;
    }

    setForm((prev) => ({
      ...prev,
      image: URL.createObjectURL(file),
    }));
  };

  const saveMedicine = async (e) => {
    e.preventDefault();

    if (user?.role !== "admin") {
      alert("Only admin can manage medicines.");
      return;
    }

    if (!form.name.trim() || form.salePrice === "" || form.stock === "") {
      alert("Medicine name, sale price aur stock required hain.");
      return;
    }

    try {
      let categoryId = null;
      const categoryName = form.category?.trim();

      if (categoryName) {
        let existingCategory = categories.find(
          (c) => c.name.toLowerCase() === categoryName.toLowerCase()
        );

        if (!existingCategory) {
          const categoryResponse = await fetch(`${API_URL}/categories/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: categoryName, description: "" }),
          });

          if (!categoryResponse.ok) {
            throw new Error(await getErrorMessage(categoryResponse));
          }

          existingCategory = await categoryResponse.json();
          setCategories((old) => [...old, existingCategory]);
        }

        categoryId = existingCategory.id;
      }

      const medicineData = {
        name: form.name.trim(),
        category_id: categoryId,
        purchase_price: Number(form.purchasePrice || 0),
        sale_price: Number(form.salePrice),
        stock_quantity: Number(form.stock),
        barcode: form.barcode || null,
        expiry_date: form.expiryDate || null,
      };

      const isEditing = editingId !== null;

      const response = await fetch(
        isEditing
          ? `${API_URL}/medicines/${editingId}`
          : `${API_URL}/medicines/`,
        {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(medicineData),
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      await loadData();

      alert(
        isEditing
          ? "Medicine successfully updated in database!"
          : "Medicine successfully added to database!"
      );

      setEditingId(null);
      setForm(emptyForm);
    } catch (error) {
      console.error("Save Medicine Error:", error);
      alert(error.message || "Medicine save nahi ho saki.");
    }
  };

  const editMedicine = (medicine) => {
    setForm({
      name: medicine.name,
      category: medicine.category,
      purchasePrice: medicine.purchasePrice,
      salePrice: medicine.salePrice,
      stock: medicine.stock,
      image: medicine.image || "",
      barcode: medicine.barcode || "",
      expiryDate: medicine.expiryDate || "",
    });

    setEditingId(medicine.id);
    setPage("Medicines");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteMedicine = async (id) => {
    if (user?.role !== "admin") {
      alert("Only admin can delete medicines.");
      return;
    }

    const confirmed = window.confirm(
      "Kya aap waqai is medicine ko database se delete karna chahte hain?"
    );
    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/medicines/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      await loadData();

      if (editingId === id) {
        setEditingId(null);
        setForm(emptyForm);
      }

      alert("Medicine database se successfully delete ho gayi!");
    } catch (error) {
      console.error("Delete Medicine Error:", error);
      alert(error.message || "Medicine delete nahi ho saki.");
    }
  };

  const addToCart = (medicine) => {
    if (medicine.stock <= 0) {
      alert("Ye medicine stock mein available nahi hai.");
      return;
    }

    setCart((old) => {
      const existing = old.find((item) => item.id === medicine.id);

      if (existing) {
        if (existing.quantity + 1 > medicine.stock) {
          alert("Available stock se zyada quantity nahi le sakte.");
          return old;
        }

        return old.map((item) =>
          item.id === medicine.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...old, { ...medicine, quantity: 1 }];
    });
  };

  const updateQuantity = (id, amount) => {
    const medicine = medicines.find((m) => m.id === id);
    if (!medicine) return;

    setCart((old) =>
      old
        .map((item) => {
          if (item.id !== id) return item;

          const newQuantity = item.quantity + amount;
          if (newQuantity > medicine.stock) {
            alert("Available stock se zyada quantity nahi le sakte.");
            return item;
          }

          return { ...item, quantity: newQuantity };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const setExactQuantity = (id, rawValue) => {
    const medicine = medicines.find((m) => m.id === id);
    if (!medicine) return;

    if (rawValue === "") {
      setCart((old) => old.filter((item) => item.id !== id));
      return;
    }

    const parsed = Number(rawValue);
    if (Number.isNaN(parsed)) return;

    if (parsed <= 0) {
      setCart((old) => old.filter((item) => item.id !== id));
      return;
    }

    if (parsed > medicine.stock) {
      alert(
        `Available stock (${medicine.stock}) se zyada quantity nahi le sakte.`
      );
      return;
    }

    setCart((old) =>
      old.map((item) =>
        item.id === id ? { ...item, quantity: Math.floor(parsed) } : item
      )
    );
  };

  const removeFromCart = (id) => {
    setCart((old) => old.filter((item) => item.id !== id));
  };

  const subtotal = cart.reduce(
    (total, item) => total + Number(item.salePrice) * item.quantity,
    0
  );

  const discount = subtotal * 0.05;
  const grandTotal = subtotal - discount;
  const cashReceived = Number(cash === "" ? grandTotal : cash);
  const change = Math.max(0, cashReceived - grandTotal);
  const remainingBalance = Math.max(0, grandTotal - cashReceived);

  const completeSale = async () => {
    if (isCompletingSale) return;

    if (!customer.trim()) {
      alert("Customer name required hai.");
      return;
    }

    if (cart.length === 0) {
      alert("Pehle medicines bill mein add karein.");
      return;
    }

    setIsCompletingSale(true);

    try {
      for (const item of cart) {
        const currentMed = medicines.find((m) => m.id === item.id);
        const currentStock = currentMed
          ? Number(currentMed.stock)
          : Number(item.stock);
        const remainingStock = Math.max(
          0,
          currentStock - Number(item.quantity)
        );

        const res = await fetch(`${API_URL}/medicines/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stock_quantity: remainingStock }),
        });

        if (!res.ok) {
          throw new Error(await getErrorMessage(res));
        }
      }

      const sale = {
        id: Date.now(),
        customer: customer.trim(),
        salesman: SALESMAN_NAME,
        items: [...cart],
        subtotal,
        discount,
        grandTotal,
        cash: cashReceived,
        remainingBalance,
        change,
        date: new Date().toLocaleString(),
      };

      await loadData();

      setSales((old) => [sale, ...old]);
      setCompletedSale(sale);

      setCart([]);
      setCustomer("");
      setCash("");
      setPosSearch("");
    } catch (error) {
      console.error("Complete Sale Error:", error);
      alert(error.message || "Sale ka stock database mein update nahi ho saka.");
    } finally {
      setIsCompletingSale(false);
    }
  };

  const newBill = () => {
    setCompletedSale(null);
    setCart([]);
    setCustomer("");
    setCash("");
    setPosSearch("");
    setPage("POS");
  };

  const adminMenu = [
    "Dashboard",
    "POS",
    "Medicines",
    "Inventory",
    "Sales",
    "Salesmen",
  ];

  const salesmanMenu = ["POS", "Medicines", "My Sales"];

  const filteredMedicines = medicines.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app" data-theme={theme}>
      {!user && (
        <header className="header">
          <h1>PENSOR 5.1</h1>
          <button type="button" className="theme-btn" onClick={changeTheme}>
            Theme: {theme.toUpperCase()}
          </button>
        </header>
      )}

      {!user ? (
        <div className="login-container">
          <form className="login-box" onSubmit={login}>
            <h2>Welcome to Pensor 5.1</h2>
            <p>Pharmacy Management System</p>

            <label>Select Account</label>
            <div className="role-buttons">
              <button
                type="button"
                className={role === "admin" ? "active" : ""}
                onClick={() => setRole("admin")}
              >
                Admin
              </button>

              <button
                type="button"
                className={role === "salesman" ? "active" : ""}
                onClick={() => setRole("salesman")}
              >
                Salesman
              </button>
            </div>

            <label>Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />

            <button type="submit" className="login-btn">
              Login as {role}
            </button>
          </form>
        </div>
      ) : (
        <>
          <div className="top-bar">
            <div>
              <button type="button" className="theme-btn" onClick={changeTheme}>
                Theme: {theme.toUpperCase()}
              </button>

              <button
                type="button"
                className="logout-btn top-logout"
                onClick={logout}
              >
                Logout
              </button>
            </div>
          </div>

          <div className="layout">
            <aside className="sidebar">
              <h2>{user.role === "admin" ? "ADMIN" : "SALESMAN"}</h2>

              {(user.role === "admin" ? adminMenu : salesmanMenu).map((item) => (
                <button
                  key={item}
                  type="button"
                  className={page === item ? "menu-active" : "menu-btn"}
                  onClick={() => {
                    setPage(item);
                    setSearch("");
                    setPosSearch("");
                  }}
                >
                  {item}
                </button>
              ))}
            </aside>

            <main className="main-content">
              {page === "Dashboard" && user.role === "admin" && (
                <>
                  <h2>Admin Dashboard</h2>
                  <p>Welcome, {SALESMAN_NAME}</p>

                  <section className="stats">
                    <div className="card">
                      <h3>Total Sales</h3>
                      <h2>{sales.length}</h2>
                    </div>

                    <div className="card">
                      <h3>Total Medicines</h3>
                      <h2>{medicines.length}</h2>
                    </div>

                    <div className="card">
                      <h3>Inventory Stock</h3>
                      <h2>
                        {medicines.reduce(
                          (total, m) => total + Number(m.stock),
                          0
                        )}
                      </h2>
                    </div>

                    <div className="card">
                      <h3>Total Revenue</h3>
                      <h2>
                        Rs.{" "}
                        {sales
                          .reduce((total, s) => total + s.grandTotal, 0)
                          .toFixed(2)}
                      </h2>
                    </div>
                  </section>
                </>
              )}

              {page === "Medicines" && (
                <section>
                  <h2>Medicine Management</h2>

                  {user.role === "admin" && (
                    <form className="medicine-form" onSubmit={saveMedicine}>
                      <h3>
                        {editingId ? "Edit Medicine" : "Add New Medicine"}
                      </h3>

                      <input
                        placeholder="Medicine Name"
                        value={form.name}
                        onChange={(e) =>
                          setForm({ ...form, name: e.target.value })
                        }
                      />

                      <input
                        placeholder="Category"
                        value={form.category}
                        onChange={(e) =>
                          setForm({ ...form, category: e.target.value })
                        }
                      />

                      <input
                        type="number"
                        placeholder="Purchase Price"
                        value={form.purchasePrice}
                        onChange={(e) =>
                          setForm({ ...form, purchasePrice: e.target.value })
                        }
                      />

                      <input
                        type="number"
                        placeholder="Sale Price"
                        value={form.salePrice}
                        onChange={(e) =>
                          setForm({ ...form, salePrice: e.target.value })
                        }
                      />

                      <input
                        type="number"
                        placeholder="Stock Quantity"
                        value={form.stock}
                        onChange={(e) =>
                          setForm({ ...form, stock: e.target.value })
                        }
                      />

                      <label>Medicine Picture</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImage}
                      />

                      {form.image && (
                        <img
                          src={form.image}
                          className="medicine-preview"
                          alt="Medicine preview"
                        />
                      )}

                      <button type="submit" className="login-btn">
                        {editingId ? "Update Medicine" : "Add Medicine"}
                      </button>
                    </form>
                  )}

                  <input
                    className="search-input"
                    placeholder="Search medicines..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />

                  <div className="medicine-list">
                    <h3>Medicine Records ({filteredMedicines.length})</h3>

                    {filteredMedicines.map((m) => (
                      <div className="medicine-item" key={m.id}>
                        {m.image && <img src={m.image} alt={m.name} />}

                        <div>
                          <h3>{m.name}</h3>
                          <p>Category: {m.category}</p>
                          <p>Sale Price: Rs. {m.salePrice}</p>
                          <p>Stock: {m.stock}</p>
                        </div>

                        {user.role === "admin" && (
                          <>
                            <button type="button" onClick={() => editMedicine(m)}>
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteMedicine(m.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {page === "POS" && (
                <section className="pos-page">
                  <h2>Pharmacy Sales Counter</h2>

                  <div className="pos-layout">
                    <div className="pos-products">
                      <h3>Select Medicines</h3>

                      <input
                        className="search-input"
                        placeholder="Search medicine by name..."
                        value={posSearch}
                        onChange={(e) => setPosSearch(e.target.value)}
                      />

                      <div className="pos-product-list">
                        {medicines
                          .filter(
                            (m) =>
                              !posSearch.trim() ||
                              m.name
                                .toLowerCase()
                                .includes(posSearch.toLowerCase())
                          )
                          .map((m) => (
                            <div className="pos-product" key={m.id}>
                              {m.image && <img src={m.image} alt={m.name} />}

                              <div>
                                <strong>{m.name}</strong>
                                <p>Rs. {m.salePrice}</p>
                                <small>Stock: {m.stock}</small>
                              </div>

                              <button
                                type="button"
                                disabled={m.stock <= 0}
                                onClick={() => addToCart(m)}
                              >
                                Add to Bill
                              </button>
                            </div>
                          ))}

                        {medicines.filter(
                          (m) =>
                            !posSearch.trim() ||
                            m.name
                              .toLowerCase()
                              .includes(posSearch.toLowerCase())
                        ).length === 0 && (
                          <p className="empty-cart">No medicine found.</p>
                        )}
                      </div>
                    </div>

                    <div className="pos-bill">
                      <h3>Customer Bill</h3>

                      <div className="cart-list">
                        {cart.length === 0 ? (
                          <p className="empty-cart">
                            No medicines selected yet.
                          </p>
                        ) : (
                          cart.map((item) => (
                            <div className="cart-item" key={item.id}>
                              <div>
                                <strong>{item.name}</strong>
                                <p>
                                  Rs. {item.salePrice} x {item.quantity}
                                </p>
                              </div>

                              <div className="quantity-controls">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, -1)}
                                >
                                  -
                                </button>

                                <input
                                  type="number"
                                  min="1"
                                  max={item.stock}
                                  value={item.quantity}
                                  onChange={(e) =>
                                    setExactQuantity(item.id, e.target.value)
                                  }
                                  aria-label={`Quantity for ${item.name}`}
                                />

                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, 1)}
                                >
                                  +
                                </button>

                                <button
                                  type="button"
                                  onClick={() => removeFromCart(item.id)}
                                >
                                  X
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="bill-summary">
                        <p>
                          Subtotal:
                          <strong>Rs. {subtotal.toFixed(2)}</strong>
                        </p>

                        <p>
                          Discount (5%):
                          <strong>Rs. {discount.toFixed(2)}</strong>
                        </p>

                        <h2>Total: Rs. {grandTotal.toFixed(2)}</h2>
                      </div>

                      <label>Customer Name</label>
                      <input
                        placeholder="Customer Name (Required)"
                        value={customer}
                        onChange={(e) => setCustomer(e.target.value)}
                      />

                      <label>Cash Received</label>
                      <input
                        type="number"
                        min="0"
                        value={cash}
                        onChange={(e) => setCash(e.target.value)}
                        placeholder="Enter cash amount"
                      />

                      <div className="bill-summary">
                        <h3>Cash Received: Rs. {cashReceived.toFixed(2)}</h3>

                        <h3 style={{ color: "red" }}>
                          Remaining Balance: Rs. {remainingBalance.toFixed(2)}
                        </h3>

                        <h3 style={{ color: "green" }}>
                          Change: Rs. {change.toFixed(2)}
                        </h3>
                      </div>

                      <button
                        type="button"
                        className="complete-sale-btn"
                        onClick={completeSale}
                        disabled={isCompletingSale}
                      >
                        {isCompletingSale ? "Saving..." : "Complete Sale"}
                      </button>

                      <button
                        type="button"
                        className="theme-btn"
                        onClick={newBill}
                      >
                        New Bill
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {page === "Sales" && user.role === "admin" && (
                <section className="card">
                  <h2>All Sales Records</h2>

                  {sales.map((sale) => (
                    <p key={sale.id}>
                      {sale.customer} | Rs. {sale.grandTotal.toFixed(2)} |{" "}
                      {sale.date}
                    </p>
                  ))}
                </section>
              )}

              {page === "My Sales" && (
                <section className="card">
                  <h2>My Sales History</h2>

                  {sales
                    .filter((s) => s.salesman === SALESMAN_NAME)
                    .map((sale) => (
                      <p key={sale.id}>
                        {sale.customer} | Rs. {sale.grandTotal.toFixed(2)} |{" "}
                        {sale.date}
                      </p>
                    ))}
                </section>
              )}

              {page === "Inventory" && user.role === "admin" && (
                <section className="card">
                  <h2>Inventory Management</h2>
                  <p>
                    Stock In / Stock Out management next phase mein banayenge.
                  </p>
                </section>
              )}

              {page === "Salesmen" && user.role === "admin" && (
                <section className="card">
                  <h2>Salesman Management</h2>
                  <p>
                    Salesman accounts management next phase mein banayenge.
                  </p>
                </section>
              )}
            </main>
          </div>
        </>
      )}

      {completedSale && (
        <div
          className="success-overlay"
          style={{
            justifyContent: "flex-start",
            paddingLeft: "24px",
            overflowY: "auto",
          }}
        >
          <div className="success-box">
            <h2>Bill Generated Successfully!</h2>
            <p>Thank you for shopping.</p>

            <div className="receipt" id="receipt">
              <h2>PENSOR 5.1</h2>
              <p className="receipt-subtitle">Pharmacy Sales Receipt</p>

              <hr />

              <div className="receipt-info">
                <p>
                  <span>Bill No:</span>
                  <strong>{completedSale.id}</strong>
                </p>

                <p>
                  <span>Customer:</span>
                  <strong>{completedSale.customer}</strong>
                </p>

                <p>
                  <span>Salesman:</span>
                  <strong>{SALESMAN_NAME}</strong>
                </p>

                <p>
                  <span>Date:</span>
                  <strong>{completedSale.date}</strong>
                </p>
              </div>

              <hr />

              <div className="receipt-items">
                {completedSale.items.map((item) => (
                  <div className="receipt-item" key={item.id}>
                    <span>
                      {item.name} x {item.quantity}
                    </span>

                    <strong>
                      Rs. {(item.salePrice * item.quantity).toFixed(2)}
                    </strong>
                  </div>
                ))}
              </div>

              <hr />

              <div className="receipt-totals">
                <p>
                  <span>Subtotal</span>
                  <strong>Rs. {completedSale.subtotal.toFixed(2)}</strong>
                </p>

                <p>
                  <span>Discount (5%)</span>
                  <strong>Rs. {completedSale.discount.toFixed(2)}</strong>
                </p>

                <h3>
                  <span>Total</span>
                  <strong>Rs. {completedSale.grandTotal.toFixed(2)}</strong>
                </h3>

                <p>
                  <span>Cash</span>
                  <strong>Rs. {completedSale.cash.toFixed(2)}</strong>
                </p>

                <p>
                  <span>Remaining Balance</span>
                  <strong>
                    Rs. {(completedSale.remainingBalance ?? 0).toFixed(2)}
                  </strong>
                </p>

                <p>
                  <span>Change</span>
                  <strong>Rs. {completedSale.change.toFixed(2)}</strong>
                </p>
              </div>

              <div className="receipt-footer">
                <strong>Bill Generated by Pensor Flash</strong>

                <div className="dancing-robot">
                  <div className="robot-antenna"></div>

                  <div className="robot-head">
                    <div className="robot-eyes">
                      <span></span>
                      <span></span>
                    </div>
                    <div className="robot-mouth"></div>
                  </div>

                  <div className="robot-body">
                    <div className="robot-chest"></div>
                  </div>

                  <div className="robot-arm left-arm"></div>
                  <div className="robot-arm right-arm"></div>
                  <div className="robot-leg left-leg"></div>
                  <div className="robot-leg right-leg"></div>
                </div>
              </div>
            </div>

            <button type="button" onClick={() => window.print()}>
              Print Receipt
            </button>
            <button type="button" onClick={newBill}>
              New Bill
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;