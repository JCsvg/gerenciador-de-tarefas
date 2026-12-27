class AddRepeatToTasks < ActiveRecord::Migration[8.1]
  def change
    add_column :tasks, :repeat, :string, null: false, default: ''
    add_check_constraint :tasks, "repeat IN ('','diaria','semanal','mensal')"
  end
end
