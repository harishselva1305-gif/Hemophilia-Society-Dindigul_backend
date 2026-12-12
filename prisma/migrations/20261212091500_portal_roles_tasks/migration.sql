ALTER TYPE "UserRole" ADD VALUE 'RECRUITER';
ALTER TYPE "UserRole" ADD VALUE 'EMPLOYEE';

CREATE TYPE "WorkTaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'COMPLETED');

CREATE TABLE "work_tasks" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" "WorkTaskStatus" NOT NULL DEFAULT 'TODO',
    "due_date" TIMESTAMP(3),
    "assignee_id" TEXT NOT NULL,
    "creator_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "work_tasks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "work_tasks_assignee_id_status_due_date_idx" ON "work_tasks"("assignee_id", "status", "due_date");
CREATE INDEX "work_tasks_creator_id_created_at_idx" ON "work_tasks"("creator_id", "created_at");

ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_assignee_id_fkey"
  FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_creator_id_fkey"
  FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
