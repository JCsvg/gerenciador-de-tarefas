class CreateTasks < ActiveRecord::Migration[8.1]
  def change
    create_table :tasks do |t|
      t.string :title, :category, :priority, :status, null: false
      t.text :notes
      t.date :due_on
      t.integer :lock_version, null: false, default: 0
      t.timestamps
      t.check_constraint "status IN ('todo','doing','done')"
      t.check_constraint "priority IN ('Alta','Média','Baixa')"
      t.check_constraint "trim(title) <> ''"
    end
  end
end
