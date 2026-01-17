-- CreateEnum
CREATE TYPE "RecurrenceUnit" AS ENUM ('DAYS', 'WEEKS', 'MONTHS', 'YEARS');

-- CreateEnum
CREATE TYPE "CostType" AS ENUM ('PER_OCCURRENCE', 'TOTAL');

-- AlterTable
ALTER TABLE "maintenance_tasks" ADD COLUMN     "completedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "costType" "CostType" NOT NULL DEFAULT 'PER_OCCURRENCE',
ADD COLUMN     "parentTaskId" TEXT,
ADD COLUMN     "recurrenceInterval" INTEGER,
ADD COLUMN     "recurrenceUnit" "RecurrenceUnit",
ADD COLUMN     "totalBudget" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "maintenance_tasks_parentTaskId_idx" ON "maintenance_tasks"("parentTaskId");

-- CreateIndex
CREATE INDEX "maintenance_tasks_nextDueDate_idx" ON "maintenance_tasks"("nextDueDate");

-- AddForeignKey
ALTER TABLE "maintenance_tasks" ADD CONSTRAINT "maintenance_tasks_parentTaskId_fkey" FOREIGN KEY ("parentTaskId") REFERENCES "maintenance_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
