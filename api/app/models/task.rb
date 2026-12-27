class Task < ActiveRecord::Base
  validates :title, :category, presence: true, length: { maximum: 120 }
  validates :status, inclusion: { in: %w[todo doing done] }
  validates :priority, inclusion: { in: %w[Alta Média Baixa] }
  REPEATS = %w[diaria semanal mensal].freeze
  validates :repeat, inclusion: { in: REPEATS }, allow_blank: true

  before_validation { self.repeat = repeat.to_s }
  after_update :schedule_next, if: -> { saved_change_to_status? && status == 'done' && repeat.present? }

  private

  # A próxima nasce na mesma transação e leva a repetição, para reabrir não duplicar.
  def schedule_next
    today = Date.current
    base = due_on || today
    step = lambda do |n|
      next base >> n if repeat == 'mensal'

      base + (n * (repeat == 'semanal' ? 7 : 1))
    end
    n = 1
    n += 1 while step.call(n) <= today
    Task.create!(title:, category:, priority:, notes:, repeat:, status: 'todo', due_on: step.call(n))
    update_columns(repeat: '')
  end
end
