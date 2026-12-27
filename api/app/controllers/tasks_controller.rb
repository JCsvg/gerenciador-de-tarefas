class TasksController < ActionController::API
  wrap_parameters false

  rescue_from ActiveRecord::RecordNotFound do
    render json: { error: 'Tarefa não encontrada.' }, status: 404
  end
  rescue_from ActiveRecord::RecordInvalid, ActionController::ParameterMissing do
    render json: { error: 'Confira título, categoria, prioridade e etapa.' }, status: 422
  end
  rescue_from ActiveRecord::StaleObjectError do
    render json: { error: 'A tarefa mudou em outra aba. Atualize antes de editar.' }, status: 409
  end

  def index
    render json: Task.order(:due_on, :id)
  end

  def create
    render json: Task.create!(fields), status: 201
  end

  def update
    task = Task.find(params[:id])
    # O Active Record inclui a versão lida pelo navegador no WHERE do UPDATE.
    task.lock_version = params.require(:lock_version)
    task.update!(fields)
    render json: task
  end

  def destroy
    task = Task.find(params[:id])
    task.lock_version = params.require(:lock_version)
    task.destroy!
    head 204
  end

  private

  def fields
    params.permit(:title, :notes, :category, :priority, :due_on, :status, :repeat)
  end
end
