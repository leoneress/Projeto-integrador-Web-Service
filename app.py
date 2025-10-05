import os
from flask import Flask, jsonify, request
from flask_sqlalchemy import SQLAlchemy
from datetime import date
from flask_cors import CORS # Essencial para a comunicação

# --- CONFIGURAÇÃO INICIAL ---
basedir = os.path.abspath(os.path.dirname(__file__))
app = Flask(__name__)
CORS(app) # Habilita o CORS para o app inteiro

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'estoque.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# --- MODELS (AS TABELAS EM FORMATO PYTHON) ---
class Categoria(db.Model):
    __tablename__ = 'Categoria'
    id_categoria = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(100), nullable=False)

class Fornecedor(db.Model):
    __tablename__ = 'Fornecedor'
    id_fornecedor = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(100), nullable=False)

class Produto(db.Model):
    __tablename__ = 'Produto'
    id_produto = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(100), nullable=False)
    descricao = db.Column(db.Text)
    preco = db.Column(db.Float, nullable=False)
    quantidade_estoque = db.Column(db.Integer, default=0)
    id_categoria = db.Column(db.Integer, db.ForeignKey('Categoria.id_categoria'))
    id_fornecedor = db.Column(db.Integer, db.ForeignKey('Fornecedor.id_fornecedor'))

class Venda(db.Model):
    __tablename__ = 'Venda'
    id_venda = db.Column(db.Integer, primary_key=True)
    data_venda = db.Column(db.String, nullable=False)
    valor_total = db.Column(db.Float, nullable=False)
    id_cliente = db.Column(db.Integer)

class ItemVenda(db.Model):
    __tablename__ = 'ItemVenda'
    id_item = db.Column(db.Integer, primary_key=True)
    id_venda = db.Column(db.Integer, db.ForeignKey('Venda.id_venda'))
    id_produto = db.Column(db.Integer, db.ForeignKey('Produto.id_produto'))
    quantidade = db.Column(db.Integer, nullable=False)
    preco_unitario = db.Column(db.Float, nullable=False)

class EntradaEstoque(db.Model):
    __tablename__ = 'EntradaEstoque'
    id_entrada = db.Column(db.Integer, primary_key=True)
    id_fornecedor = db.Column(db.Integer, db.ForeignKey('Fornecedor.id_fornecedor'))
    id_produto = db.Column(db.Integer, db.ForeignKey('Produto.id_produto'))
    quantidade = db.Column(db.Integer, nullable=False)
    data_entrada = db.Column(db.String, nullable=False)

# --- FUNÇÃO AUXILIAR (SERIALIZER) ---
def product_serializer(product):
    return {
        'id_produto': product.id_produto,
        'nome': product.nome,
        'descricao': product.descricao,
        'preco': float(product.preco),
        'quantidade_estoque': product.quantidade_estoque,
        'id_categoria': product.id_categoria,
        'id_fornecedor': product.id_fornecedor
    }

# --- ENDPOINTS (AS ROTAS DA API) ---
@app.route('/')
def index():
    return jsonify({'mensagem': 'API de Estoque no ar! Use os endpoints corretos.'})

@app.route('/produtos', methods=['GET', 'POST'])
def gerenciar_produtos():
    if request.method == 'POST':
        data = request.json
        categoria = Categoria.query.get(data.get('id_categoria'))
        fornecedor = Fornecedor.query.get(data.get('id_fornecedor'))
        if not categoria: return jsonify({'erro': f"Categoria com ID {data.get('id_categoria')} não encontrada."}), 404
        if not fornecedor: return jsonify({'erro': f"Fornecedor com ID {data.get('id_fornecedor')} não encontrado."}), 404
        
        novo_produto = Produto(
            nome=data['nome'], preco=data['preco'], quantidade_estoque=data.get('quantidade_estoque', 0),
            id_categoria=data['id_categoria'], id_fornecedor=data['id_fornecedor']
        )
        db.session.add(novo_produto)
        db.session.commit()
        return jsonify({'mensagem': 'Produto cadastrado com sucesso!', 'produto': product_serializer(novo_produto)}), 201
    
    produtos = Produto.query.all()
    return jsonify([product_serializer(p) for p in produtos]), 200

@app.route('/categorias', methods=['POST'])
def criar_categoria():
    data = request.json
    nova_categoria = Categoria(nome=data['nome'])
    db.session.add(nova_categoria)
    db.session.commit()
    return jsonify({'mensagem': 'Categoria criada com sucesso!', 'id': nova_categoria.id_categoria}), 201

@app.route('/fornecedores', methods=['POST'])
def criar_fornecedor():
    data = request.json
    novo_fornecedor = Fornecedor(nome=data['nome'])
    db.session.add(novo_fornecedor)
    db.session.commit()
    return jsonify({'mensagem': 'Fornecedor criado com sucesso!', 'id': novo_fornecedor.id_fornecedor}), 201

@app.route('/produtos/<int:id_produto>', methods=['GET'])
def produto_especifico(id_produto):
    produto = Produto.query.get_or_404(id_produto)
    return jsonify(product_serializer(produto))

@app.route('/entradas', methods=['POST'])
def registrar_entrada():
    data = request.json
    produto = Produto.query.get(data['id_produto'])
    if not produto: return jsonify({'erro': 'Produto não encontrado'}), 404
    nova_entrada = EntradaEstoque(id_produto=data['id_produto'], id_fornecedor=data.get('id_fornecedor'), quantidade=data['quantidade'], data_entrada=date.today().strftime('%Y-%m-%d'))
    db.session.add(nova_entrada)
    produto.quantidade_estoque += data['quantidade']
    db.session.commit()
    return jsonify({'mensagem': 'Entrada registrada!', 'novo_estoque': produto.quantidade_estoque}), 201

@app.route('/vendas', methods=['POST'])
def registrar_venda():
    data = request.json
    itens = data['itens']
    for item in itens:
        produto = Produto.query.get(item['id_produto'])
        if not produto or produto.quantidade_estoque < item['quantidade']: return jsonify({'erro': f"Estoque insuficiente para o produto ID {item['id_produto']}"}), 400
    try:
        valor_total_venda = sum(Produto.query.get(item['id_produto']).preco * item['quantidade'] for item in itens)
        nova_venda = Venda(id_cliente=data.get('id_cliente'), data_venda=date.today().strftime('%Y-%m-%d'), valor_total=valor_total_venda)
        db.session.add(nova_venda)
        db.session.flush()
        for item in itens:
            produto = Produto.query.get(item['id_produto'])
            novo_item_venda = ItemVenda(id_venda=nova_venda.id_venda, id_produto=item['id_produto'], quantidade=item['quantidade'], preco_unitario=produto.preco)
            db.session.add(novo_item_venda)
            produto.quantidade_estoque -= item['quantidade']
        db.session.commit()
        return jsonify({'mensagem': 'Venda registrada com sucesso!', 'id_venda': nova_venda.id_venda}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': f'Erro ao processar venda: {str(e)}'}), 500

# --- RODA O SERVIDOR ---
if __name__ == '__main__':
    app.run(debug=True)