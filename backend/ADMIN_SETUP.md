Quick steps to enable admin flag in DB

1. Create and apply EF Core migration (example):

   dotnet ef migrations add AddIsAdminToUsers -p src/Infrastructure -s . -o src/Infrastructure/Migrations
   dotnet ef database update -p src/Infrastructure -s .

2. Alternatively, run SQL to add column:

   ALTER TABLE "Users" ADD COLUMN "IsAdmin" boolean NOT NULL DEFAULT false;

3. To mark a user as admin (replace <user-id> with actual GUID):

   UPDATE "Users" SET "IsAdmin" = true WHERE "Id" = '<user-id>';

Note: In production, ensure admin changes are restricted to authorized operators. The API now includes IsAdmin on User model and the Users.Update endpoint accepts IsAdmin; add server-side authorization as needed.