import sqlite3

print("--- Iniciando a criação do banco de dados ---")

# Conecta ao banco de dados (isso cria o arquivo 'estoque.db' se ele não existir)
conn = sqlite3.connect('estoque.db')
cursor = conn.cursor()
print("Conexão estabelecida.")

# Lê o conteúdo do arquivo schema.sql
try:
    with open('schema.sql', 'r', encoding='utf-8') as f:
        sql_script = f.read()
    print("Arquivo 'schema.sql' lido com sucesso.")

    # Executa todo o script SQL de uma vez
    cursor.executescript(sql_script)
    print("Script SQL executado, tabelas criadas.")

    # Salva as alterações
    conn.commit()
    print("Alterações salvas (commit) no banco de dados.")

except FileNotFoundError:
    print("\nERRO: O arquivo 'schema.sql' não foi encontrado. Verifique se ele está na mesma pasta.")
except Exception as e:
    print(f"\nOcorreu um erro: {e}")
    conn.rollback()
finally:
    # Fecha a conexão
    conn.close()
    print("Conexão fechada.")
    print("\n--- Processo finalizado ---")
    print("O banco de dados 'estoque.db' foi criado com sucesso!")