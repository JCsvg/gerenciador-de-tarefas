ENV['RAILS_ENV'] = 'test'
require_relative '../config/environment'
require 'rails/test_help'

class TasksTest < ActionDispatch::IntegrationTest
  PATH = '/api/v1/tasks'.freeze
  DATA = { title: 'Estudar', category: 'Pessoal', priority: 'Alta', status: 'todo' }.freeze

  def test_create_move_and_delete
    post PATH, params: DATA, as: :json
    assert_response :created
    url = "#{PATH}/#{response.parsed_body['id']}"
    patch url, params: { status: 'done', lock_version: 0 }, as: :json
    assert_equal 'done', response.parsed_body['status']
    delete url, params: { lock_version: 1 }, as: :json
    assert_response :no_content
    get PATH
    assert_empty response.parsed_body
  end

  def test_reject_invalid_data
    [{ title: ' ' }, { priority: 'Urgente' }, { status: 'other' }, { repeat: 'anual' }].each do |fields|
      post PATH, params: DATA.merge(fields), as: :json
      assert_response 422
    end
  end

  def test_recurring_task_schedules_the_next_one_once
    task = Task.create!(DATA.merge(repeat: 'semanal', due_on: Date.current))
    patch "#{PATH}/#{task.id}", params: { status: 'done', lock_version: 0 }, as: :json
    assert_response :success
    assert_equal '', response.parsed_body['repeat']
    following = Task.where.not(id: task.id).sole
    assert_equal [Date.current + 7, 'todo', 'semanal'], [following.due_on, following.status, following.repeat]
    task.reload.update!(status: 'todo')
    task.update!(status: 'done')
    assert_equal 2, Task.count
  end

  def test_old_tab_cannot_overwrite
    task = Task.create!(DATA)
    task.update!(title: 'Revisar')
    patch "#{PATH}/#{task.id}", params: { title: 'Outra', lock_version: 0 }, as: :json
    assert_response :conflict
    assert_equal 'Revisar', task.reload.title
  end
end
