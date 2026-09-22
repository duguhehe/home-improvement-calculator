<?php

namespace App\Policies;

use App\Models\Calculator;
use App\Models\User;

class CalculatorPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can_access_admin;
    }

    public function view(User $user, Calculator $calculator): bool
    {
        return $user->can_access_admin;
    }

    public function create(User $user): bool
    {
        return $user->can_edit_content;
    }

    public function update(User $user, Calculator $calculator): bool
    {
        return $user->can_edit_content;
    }

    public function delete(User $user, Calculator $calculator): bool
    {
        return $user->can_edit_content && $calculator->status !== 'published';
    }

    public function publish(User $user, Calculator $calculator): bool
    {
        return $user->can_publish_content;
    }
}
