-- Add the new enum value in its own migration/transaction.
-- It must be committed before migration 20261128181000 references SUPER_ADMIN.
alter type public.user_role add value if not exists 'SUPER_ADMIN';
