# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "tasks", force: :cascade do |t|
    t.string "title", null: false
    t.string "category", null: false
    t.string "priority", null: false
    t.string "status", null: false
    t.text "notes"
    t.date "due_on"
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "repeat", default: "", null: false
    t.check_constraint "TRIM(BOTH FROM title) <> ''::text"
    t.check_constraint "repeat::text = ANY (ARRAY[''::character varying::text, 'diaria'::character varying::text, 'semanal'::character varying::text, 'mensal'::character varying::text])"
    t.check_constraint "priority::text = ANY (ARRAY['Alta'::character varying::text, 'Média'::character varying::text, 'Baixa'::character varying::text])"
    t.check_constraint "status::text = ANY (ARRAY['todo'::character varying::text, 'doing'::character varying::text, 'done'::character varying::text])"
  end
end
