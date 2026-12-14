class Task < ActiveRecord::Base
  validates :title, :category, presence: true, length: { maximum: 120 }
  validates :status, inclusion: { in: %w[todo doing done] }
  validates :priority, inclusion: { in: %w[Alta Média Baixa] }
end
