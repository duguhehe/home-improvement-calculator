<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreateAdminUser extends Command
{
    protected $signature = 'admin:create {--role= : reader, editor, or publisher}';

    protected $description = 'Interactively create an authorized CMS administrator without a default credential';

    public function handle(AuditLogger $audit): int
    {
        $role = (string) ($this->option('role') ?: $this->choice('Role', ['reader', 'editor', 'publisher'], 'reader'));
        $data = [
            'name' => (string) $this->ask('Name'),
            'email' => mb_strtolower((string) $this->ask('Email')),
            'password' => (string) $this->secret('Password'),
            'password_confirmation' => (string) $this->secret('Confirm password'),
            'role' => $role,
        ];
        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email:rfc', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
            'role' => ['required', 'in:reader,editor,publisher'],
        ]);
        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'can_access_admin' => true,
            'can_edit_content' => in_array($role, ['editor', 'publisher'], true),
            'can_publish_content' => $role === 'publisher',
        ]);
        $audit->record(null, 'admin_create', $user, null, ['name' => $user->name, 'email' => $user->email, 'role' => $role]);
        $this->info("Administrator {$user->email} created with the {$role} role.");

        return self::SUCCESS;
    }
}
