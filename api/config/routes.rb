Rails.application.routes.draw do
  resources :tasks, path: '/api/v1/tasks', only: %i[index create update destroy]
end
