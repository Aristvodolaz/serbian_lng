import { MigrationInterface, QueryRunner } from 'typeorm';

// Single active refresh token per user (rotation + revocation). Guarded
// (IF NOT EXISTS) to stay idempotent against a schema already reconciled
// by TYPEORM_SYNCHRONIZE.
export class UserRefreshTokenHash1799000000000 implements MigrationInterface {
  name = 'UserRefreshTokenHash1799000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DO $$
       BEGIN
         IF NOT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_name = 'users' AND column_name = 'refreshTokenHash'
         ) THEN
           ALTER TABLE "users" ADD COLUMN "refreshTokenHash" varchar NULL;
         END IF;
         IF NOT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_name = 'users' AND column_name = 'previousRefreshTokenHash'
         ) THEN
           ALTER TABLE "users" ADD COLUMN "previousRefreshTokenHash" varchar NULL;
         END IF;
       END $$`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "refreshTokenHash"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "previousRefreshTokenHash"`);
  }
}
