
const API_URL = 'http://127.0.0.1:5000';
let cartItems = [];

// --- FUNÇÕES DE INTEGRAÇÃO COM A API ---

async function fetchAndRenderProducts() {
    try {
        const response = await fetch(`${API_URL}/produtos`);
        const produtos = await response.json();
        renderQuickAddGrid(produtos);
    } catch (error) {
        console.error("Erro ao carregar produtos da API:", error);
        document.querySelector('.products-grid').innerHTML = '<p style="text-align:center; width:100%; color:red;">Falha ao conectar com a API.</p>';
    }
}

function renderQuickAddGrid(produtos) {
    const productsGrid = document.querySelector('.products-grid');
    productsGrid.innerHTML = '';
    const productCategoryDiv = document.createElement('div');
    productCategoryDiv.className = 'product-category';
    if (produtos.length === 0) {
        productCategoryDiv.innerHTML = '<p style="text-align:center; width:100%;">Nenhum produto cadastrado na API.</p>';
    } else {
        produtos.forEach(p => {
            const productItem = document.createElement('div');
            productItem.className = 'product-item';
            productItem.textContent = `🛒 ${p.nome}`;
            productItem.addEventListener('click', () => {
                addToCart(p.nome, 1, p.id_categoria.toString(), p.id_produto);
                productItem.style.background = '#27ae60'; productItem.style.color = 'white';
                setTimeout(() => { productItem.style.background = ''; productItem.style.color = ''; }, 500);
            });
            productCategoryDiv.appendChild(productItem);
        });
    }
    productsGrid.appendChild(productCategoryDiv);
}

async function renderProductTable() {
    const tableBody = document.getElementById('product-table-body');
    if (!tableBody) return;
    tableBody.innerHTML = '<tr><td colspan="4">Carregando estoque...</td></tr>';
    try {
        const response = await fetch(`${API_URL}/produtos`);
        const produtos = await response.json();
        tableBody.innerHTML = '';
        if (produtos.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4">Nenhum produto no estoque.</td></tr>';
        } else {
            produtos.forEach(p => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${p.id_produto}</td>
                    <td>${p.nome}</td>
                    <td>R$ ${p.preco.toFixed(2)}</td>
                    <td>${p.quantidade_estoque}</td>
                `;
                tableBody.appendChild(row);
            });
        }
    } catch (error) {
        tableBody.innerHTML = '<tr><td colspan="4" style="color:red;">Erro ao carregar estoque.</td></tr>';
    }
}

async function handleNewCategory(event) {
    event.preventDefault();
    const name = document.getElementById('categoryName').value.trim();
    if (!name) { alert('Digite o nome da categoria.'); return; }
    try {
        const response = await fetch(`${API_URL}/categorias`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: name }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro);
        alert(`Categoria "${name}" adicionada com sucesso! (ID: ${result.id})`);
        event.target.reset();
    } catch (error) { alert(`Erro: ${error.message}`); }
}

async function handleNewSupplier(event) {
    event.preventDefault();
    const name = document.getElementById('supplierName').value.trim();
    if (!name) { alert('Digite o nome do fornecedor.'); return; }
    try {
        const response = await fetch(`${API_URL}/fornecedores`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: name }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro);
        alert(`Fornecedor "${name}" adicionado com sucesso! (ID: ${result.id})`);
        event.target.reset();
    } catch (error) { alert(`Erro: ${error.message}`); }
}

async function handleNewProduct(event) {
    event.preventDefault();
    const produto = {
        nome: document.getElementById('productName').value.trim(),
        preco: parseFloat(document.getElementById('productPrice').value),
        quantidade_estoque: parseInt(document.getElementById('productStock').value),
        id_categoria: parseInt(document.getElementById('productCategoryId').value),
        id_fornecedor: parseInt(document.getElementById('productSupplierId').value)
    };

    if (!produto.nome || isNaN(produto.preco) || isNaN(produto.id_categoria) || isNaN(produto.id_fornecedor)) {
        alert("Por favor, preencha todos os campos do produto corretamente.");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/produtos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(produto)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro);
        alert(`Produto "${result.produto.nome}" adicionado com sucesso! (ID: ${result.produto.id_produto})`);
        event.target.reset();
        fetchAndRenderProducts();
    } catch (error) {
        alert(`Erro ao criar produto: ${error.message}`);
    }
}

async function handleStockEntry(event) {
    event.preventDefault();
    const entrada = {
        id_produto: parseInt(document.getElementById('stockProduct').value),
        quantidade: parseInt(document.getElementById('stockQuantity').value),
        id_fornecedor: 1
    };
    if (isNaN(entrada.id_produto) || isNaN(entrada.quantidade)) { alert("Preencha ID e Quantidade com números."); return; }
    try {
        const response = await fetch(`${API_URL}/entradas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entrada) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro);
        alert(`Estoque atualizado! Novo estoque do produto ${entrada.id_produto}: ${result.novo_estoque}`);
        event.target.reset();
    } catch (error) { alert(`Erro: ${error.message}`); }
}

async function handleFinalizePurchase() {
    if (!document.getElementById('customerName').value.trim()) { alert("Preencha o nome do cliente."); return; }
    if (cartItems.length === 0) { alert("Carrinho vazio!"); return; }
    const venda = { itens: cartItems.map(item => ({ id_produto: item.id, quantidade: item.quantity })) };
    const confirmBtn = document.getElementById('confirmPurchase');
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Processando...';
    try {
        const response = await fetch(`${API_URL}/vendas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(venda) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro);
        alert(`Venda registrada com sucesso! (ID da Venda: ${result.id_venda})`);
        cartItems = [];
        updateCartDisplay();
        updateTotalItems();
        closePurchaseModal();
    } catch (error) { alert(`Erro: ${error.message}`); }
    finally { confirmBtn.disabled = false; confirmBtn.textContent = '✅ Finalizar Compra'; }
}

const cartItemsContainer = document.getElementById('cartItems');
const totalItemsSpan = document.getElementById('totalItems');
const clearCartBtn = document.getElementById('clearCart');
const buyNowBtn = document.getElementById('buyNow');
const purchaseModal = document.getElementById('purchaseModal');
const closeModal = document.querySelector('.close');
const cancelPurchaseBtn = document.getElementById('cancelPurchase');
const purchaseItemsContainer = document.getElementById('purchaseItems');
const purchaseTotalItemsSpan = document.getElementById('purchaseTotalItems');

function addToCart(name, quantity, category = '', id) {
    const existingItem = cartItems.find(item => item.id === id);
    if (existingItem) { existingItem.quantity += quantity; } else { cartItems.push({ id, name, quantity, category }); }
    updateCartDisplay();
    updateTotalItems();
}

function removeFromCart(id) {
    cartItems = cartItems.filter(item => item.id !== id);
    updateCartDisplay();
    updateTotalItems();
}

function updateQuantity(id, newQuantity) {
    const item = cartItems.find(item => item.id === id);
    if (item) {
        if (newQuantity <= 0) { removeFromCart(id); } else { item.quantity = newQuantity; }
        updateCartDisplay();
        updateTotalItems();
    }
}

function updateCartDisplay() {
    if (cartItems.length === 0) { cartItemsContainer.innerHTML = `<div class="empty-cart"><p style="text-align: center; color: #666;">Seu carrinho está vazio</p></div>`; return; }
    cartItemsContainer.innerHTML = cartItems.map(item => `
        <div class="cart-item">
            <div class="item-info"><span class="item-name">${item.name}</span></div>
            <div class="item-controls">
                <div class="quantity-controls">
                    <button class="quantity-btn" onclick="updateQuantity(${item.id}, ${item.quantity - 1})">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateQuantity(${item.id}, ${item.quantity + 1})">+</button>
                </div>
                <button class="remove-btn" onclick="removeFromCart(${item.id})">Remover</button>
            </div>
        </div>`).join('');
}

function updateTotalItems() {
    const total = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    totalItemsSpan.textContent = total;
    if (buyNowBtn) { buyNowBtn.disabled = total === 0; }
}

function clearCart() { cartItems = []; updateCartDisplay(); updateTotalItems(); }
function openPurchaseModal() { if (cartItems.length === 0) return; updatePurchaseSummary(); purchaseModal.style.display = 'block'; }
function closePurchaseModal() { purchaseModal.style.display = 'none'; }
function updatePurchaseSummary() {
    const total = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    purchaseTotalItemsSpan.textContent = total;
    purchaseItemsContainer.innerHTML = cartItems.map(item => `<div class="purchase-item"><span class="purchase-item-name">${item.name}</span><span class="purchase-item-quantity">${item.quantity}x</span></div>`).join('');
}

const navButtons = document.querySelectorAll('.nav-btn');
const pageSections = document.querySelectorAll('.page-section');

function showSection(targetId) {
    pageSections.forEach(section => section.classList.remove('active'));
    navButtons.forEach(button => button.classList.remove('active'));
    const targetSection = document.getElementById(targetId);
    if (targetSection) targetSection.classList.add('active');
    const activeButton = document.querySelector(`.nav-btn[data-target="${targetId}"]`);
    if (activeButton) activeButton.classList.add('active');
    if (targetId === 'estoque-section') {
        renderProductTable();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    fetchAndRenderProducts();
    showSection('venda-section');
});

navButtons.forEach(button => {
    button.addEventListener('click', () => {
        // LINHA CORRIGIDA
        const target = button.getAttribute('data-target');
        showSection(target);
    });
});

document.getElementById('categoryForm').addEventListener('submit', handleNewCategory);
document.getElementById('supplierForm').addEventListener('submit', handleNewSupplier);
document.getElementById('productForm').addEventListener('submit', handleNewProduct);
document.getElementById('stockForm').addEventListener('submit', handleStockEntry);
document.getElementById('confirmPurchase').addEventListener('click', handleFinalizePurchase);
clearCartBtn.addEventListener('click', clearCart);
buyNowBtn.addEventListener('click', openPurchaseModal);
closeModal.addEventListener('click', closePurchaseModal);
cancelPurchaseBtn.addEventListener('click', closePurchaseModal);
window.addEventListener('click', (event) => { if (event.target === purchaseModal) { closePurchaseModal(); } });