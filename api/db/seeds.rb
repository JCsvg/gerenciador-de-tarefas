return if Task.exists?

[
  ['Revisar o fluxo de cadastro', 'Design', 'Alta', 'todo', 0, 'Conferir os estados de erro e a versão para celular.'],
  ['Organizar leituras da semana', 'Estudo', 'Média', 'todo', 2, 'Separar dois artigos sobre acessibilidade.'],
  ['Planejar a próxima entrega', 'Produto', 'Baixa', 'todo', 5, ''],
  ['Implementar busca por título', 'Código', 'Alta', 'doing', 1, 'Incluir categorias e notas na consulta.'],
  ['Preparar a apresentação', 'Estudo', 'Média', 'doing', 3, 'Selecionar exemplos para a demonstração.'],
  ['Definir a paleta de cores', 'Design', 'Média', 'done', -1, 'Validar contraste dos botões.'],
  ['Configurar o PostgreSQL', 'Código', 'Baixa', 'done', 0, '']
].each do |title, category, priority, status, days, notes|
  Task.create!(title:, category:, priority:, status:, due_on: Date.current + days, notes:)
end
