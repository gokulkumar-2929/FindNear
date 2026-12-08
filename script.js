
// FINDNEAR - FRONTEND JAVASCRIPT

const $ = id => document.getElementById(id);
const API = "http://localhost:5000/api";

let token = localStorage.getItem("findnearToken");
let currentUser = JSON.parse(localStorage.getItem("findnearUser") || "null");
let items = [];
let notifications = JSON.parse(localStorage.getItem("findnearNotifications")) || [];
let selectedPhoto = "";

// API REQUEST
async function request(url, options = {}) {
    const response = await fetch(API + url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) throw new Error(data.message || "Request failed");
    return data;
}

// AUTH SCREEN
function openApp() {
    $("authScreen").style.display = "none";
    document.querySelector(".app-container").style.display = "flex";

    if (currentUser) {
        document.querySelector(".topbar h2").textContent =
            "Welcome back, " + currentUser.name + "!";
        document.querySelector(".profile-mini strong").textContent =
            currentUser.name;
    }

    loadItems();
}

function showAuth(register) {
    $("loginForm").hidden = register;
    $("registerForm").hidden = !register;
    $("authTitle").textContent = register ? "Create Account" : "Welcome Back!";
    $("authMessage").textContent = "";
}

$("showRegister").addEventListener("click", e => {
    e.preventDefault();
    showAuth(true);
});

$("showLogin").addEventListener("click", e => {
    e.preventDefault();
    showAuth(false);
});

// REGISTER
$("registerForm").addEventListener("submit", async e => {
    e.preventDefault();

    try {
        await request("/register", {
            method: "POST",
            body: JSON.stringify({
                name: $("registerName").value.trim(),
                email: $("registerEmail").value.trim(),
                password: $("registerPassword").value
            })
        });

        alert("Registration successful! Please login.");
        $("loginEmail").value = $("registerEmail").value;
        $("registerForm").reset();
        showAuth(false);

    } catch (err) {
        $("authMessage").textContent = err.message;
    }
});

// LOGIN
$("loginForm").addEventListener("submit", async e => {
    e.preventDefault();

    try {
        const data = await request("/login", {
            method: "POST",
            body: JSON.stringify({
                email: $("loginEmail").value.trim(),
                password: $("loginPassword").value
            })
        });

        token = data.token;
        currentUser = data.user;

        localStorage.setItem("findnearToken", token);
        localStorage.setItem("findnearUser", JSON.stringify(currentUser));

        openApp();

    } catch (err) {
        $("authMessage").textContent = err.message;
    }
});

// LOGOUT
$("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("findnearToken");
    localStorage.removeItem("findnearUser");
    token = null;
    currentUser = null;
    items = [];

    document.querySelector(".app-container").style.display = "none";
    $("authScreen").style.display = "grid";
    $("loginForm").reset();
    showAuth(false);
});

// DARK MODE
const themeBtn = $("themeBtn");

if (localStorage.getItem("findnearTheme") === "dark") {
    document.body.classList.add("dark-mode");
    themeBtn.textContent = "☀️";
}

themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");

    const dark = document.body.classList.contains("dark-mode");
    themeBtn.textContent = dark ? "☀️" : "🌙";
    localStorage.setItem("findnearTheme", dark ? "dark" : "light");
});

// PHOTO PREVIEW
const itemImage = $("itemImage");
const photoPreview = document.createElement("div");
photoPreview.className = "photo-preview";
itemImage.parentElement.appendChild(photoPreview);

itemImage.addEventListener("change", () => {
    const file = itemImage.files[0];
    selectedPhoto = "";
    photoPreview.innerHTML = "";

    if (!file) return;

    if (!file.type.startsWith("image/") || file.size > 1024 * 1024) {
        alert("Choose a valid image smaller than 1 MB.");
        itemImage.value = "";
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        selectedPhoto = reader.result;
        photoPreview.innerHTML =
            `<img src="${selectedPhoto}" class="photo-preview-img" alt="Preview">`;
    };
    reader.readAsDataURL(file);
});

// SAFE TEXT
function safe(value) {
    return String(value || "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#39;"
    })[c]);
}

// LOAD ITEMS FROM MONGODB
async function loadItems() {
    try {
        const data = await request("/items");

        items = data.map(item => ({
            id: item._id,
            name: item.itemName,
            type: item.type,
            category: item.category,
            description: item.description,
            location: item.location,
            date: item.createdAt
                ? new Date(item.createdAt).toLocaleDateString()
                : "",
            reporter: item.contact || "Student",
            image: item.image || "",
            recovered: item.status === "Recovered",
            claims: item.claims || []
        }));

        renderAll();

    } catch (err) {
        alert("Unable to load items: " + err.message);
    }
}

// NAVIGATION
function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page =>
        page.classList.remove("active"));

    document.querySelectorAll(".nav-link").forEach(link =>
        link.classList.toggle("active", link.dataset.page === pageId));

    $(pageId).classList.add("active");
    renderAll();
}

document.querySelectorAll("[data-page], [data-goto]").forEach(button => {
    button.addEventListener("click", () =>
        showPage(button.dataset.page || button.dataset.goto));
});

$("notificationBtn").addEventListener("click", () =>
    showPage("notifications"));

// ITEM CARD
function itemCard(item) {
    return `
        <article class="item-card">
            <div class="item-top">
                <span class="item-type ${safe(item.type).toLowerCase()}">
                    ${safe(item.type)}
                </span>
                <span class="item-category">${safe(item.category)}</span>
            </div>
            ${item.image ? `<img src="${safe(item.image)}" class="item-photo" alt="Item photo">` : ""}
            <h3>${safe(item.name)}</h3>
            <p>${safe(item.description)}</p>
            <div class="item-meta">
                <span>⌖ ${safe(item.location)}</span>
                <span>▣ ${safe(item.date)}</span>
                <span>Reported by ${safe(item.reporter)}</span>
            </div>
            ${!item.recovered
                ? `<button class="item-action" data-claim="${safe(item.id)}">I'm the Owner</button>`
                : `<span class="status-label done">Recovered</span>`}
        </article>`;
}

// DASHBOARD
function renderDashboard() {
    $("totalReports").textContent = items.length;
    $("lostCount").textContent = items.filter(i => i.type === "Lost").length;
    $("foundCount").textContent = items.filter(i => i.type === "Found").length;
    $("recoveredCount").textContent = items.filter(i => i.recovered).length;

    $("recentItems").innerHTML = items.length
        ? [...items].reverse().slice(0, 3).map(itemCard).join("")
        : `<div class="empty-state">No reports yet.</div>`;
}

// BROWSE
function renderBrowse() {
    const search = $("searchInput").value.toLowerCase();
    const category = $("categoryFilter").value;
    const type = $("typeFilter").value;

    const filtered = items.filter(item =>
        (item.name + " " + item.description + " " + item.location)
            .toLowerCase().includes(search) &&
        (!category || item.category === category) &&
        (!type || item.type === type));

    $("browseItems").innerHTML = filtered.length
        ? [...filtered].reverse().map(itemCard).join("")
        : `<div class="empty-state">No matching items found.</div>`;
}

$("searchInput").addEventListener("input", renderBrowse);
$("categoryFilter").addEventListener("change", renderBrowse);
$("typeFilter").addEventListener("change", renderBrowse);

// REPORT ITEM
$("itemDate").value = new Date().toISOString().split("T")[0];

$("reportForm").addEventListener("submit", async e => {
    e.preventDefault();

    try {
        const data = {
            itemName: $("itemName").value.trim(),
            type: document.querySelector('input[name="reportType"]:checked').value,
            category: $("itemCategory").value,
            description: $("itemDescription").value.trim(),
            location: $("itemLocation").value.trim(),
            contact: $("reporterName").value.trim(),
            image: selectedPhoto
        };

        await request("/items", {
            method: "POST",
            body: JSON.stringify(data)
        });

        notifications.push({
            message: data.type + " report submitted: " + data.itemName,
            date: new Date().toLocaleString()
        });

        localStorage.setItem("findnearNotifications", JSON.stringify(notifications));

        $("reportForm").reset();
        selectedPhoto = "";
        photoPreview.innerHTML = "";
        $("itemDate").value = new Date().toISOString().split("T")[0];

        alert("Report submitted successfully!");
        await loadItems();
        showPage("dashboard");

    } catch (err) {
        alert("Report failed: " + err.message);
    }
});

// POSSIBLE MATCHES
function findMatches() {
    const lost = items.filter(i => i.type === "Lost" && !i.recovered);
    const found = items.filter(i => i.type === "Found" && !i.recovered);
    let matches = [];

    lost.forEach(a => found.forEach(b => {
        let score = 0;
        if (a.category === b.category) score++;

        const words = a.name.toLowerCase().split(/\s+/);
        const text = (b.name + " " + b.description).toLowerCase();

        if (words.some(w => w.length > 2 && text.includes(w))) score++;
        if (a.location.toLowerCase() === b.location.toLowerCase()) score++;

        if (score >= 2) matches.push({ a, b, score });
    }));

    $("matchesContainer").innerHTML = matches.length
        ? matches.map(m => `
            <div class="item-card">
                <span class="item-type found">Possible Match</span>
                <h3>${safe(m.a.name)}</h3>
                <p>Lost report: ${safe(m.a.location)}</p>
                <p>Found item: ${safe(m.b.name)}</p>
                <p>Found at: ${safe(m.b.location)}</p>
                <p>Matching factors: ${m.score}/3</p>
                <p>Verify identifying details before claiming.</p>
            </div>`).join("")
        : `<div class="empty-state">No possible matches found yet.</div>`;
}

// CLAIM ITEM
async function submitClaim(id) {
    const item = items.find(i => i.id === id);
    if (!item) return;

    if (item.claims.some(c => c.claimantName === currentUser.name)) {
        alert("You have already submitted a claim for this item.");
        return;
    }

    const message = prompt("Enter details to help verify ownership:");
    if (!message || !message.trim()) return;

    try {
        await request(`/items/${id}/claim`, {
            method: "POST",
            body: JSON.stringify({
                claimantName: currentUser.name,
                message: message.trim()
            })
        });

        alert("Claim submitted for verification.");
        await loadItems();

    } catch (err) {
        alert("Claim failed: " + err.message);
    }
}

document.addEventListener("click", e => {
    const button = e.target.closest("[data-claim]");
    if (button) submitClaim(button.dataset.claim);
});

// MY ACTIVITY
function renderActivity() {
    const ownReports = items.filter(i =>
        i.reporter.toLowerCase() === currentUser.name.toLowerCase());

    const reports = ownReports.map(i => `
        <div class="activity-card">
            <div>
                <h3>${safe(i.name)}</h3>
                <p>${safe(i.type)} report · ${safe(i.location)}</p>
            </div>
            ${i.recovered
                ? `<span class="status-label done">Recovered</span>`
                : `<button class="item-action" data-recover="${safe(i.id)}">Mark Recovered</button>`}
        </div>`);

    const myClaims = items.flatMap(i => i.claims
        .filter(c => c.claimantName === currentUser.name)
        .map(c => `
            <div class="activity-card">
                <div><h3>Claim: ${safe(i.name)}</h3>
                <p>Submitted by ${safe(c.claimantName)}</p></div>
                <span class="status-label">${safe(c.status)}</span>
            </div>`));

    $("activityContainer").innerHTML =
        [...reports, ...myClaims].join("") ||
        `<div class="empty-state">Your activity will appear here.</div>`;
}

// RECOVER ITEM
document.addEventListener("click", async e => {
    const button = e.target.closest("[data-recover]");
    if (!button) return;

    try {
        await request(`/items/${button.dataset.recover}/recover`, {
            method: "PATCH"
        });

        alert("Item marked as recovered.");
        await loadItems();

    } catch (err) {
        alert("Update failed: " + err.message);
    }
});

// NOTIFICATIONS
function renderNotifications() {
    $("notificationList").innerHTML = notifications.length
        ? [...notifications].reverse().map(n => `
            <div class="activity-card">
                <div><h3>${safe(n.message)}</h3>
                <p>${safe(n.date)}</p></div>
                <span class="status-label done">Update</span>
            </div>`).join("")
        : `<div class="empty-state">No notifications yet.</div>`;
}

// RENDER ALL
function renderAll() {
    renderDashboard();
    renderBrowse();
    findMatches();
    renderActivity();
    renderNotifications();
}

// START
document.querySelector(".app-container").style.display = "none";

if (token && currentUser) {
    openApp();
} else {
    $("authScreen").style.display = "grid";
}
