-- AlterTable
ALTER TABLE "Attachment" ADD COLUMN "actionId" INTEGER REFERENCES "TeamAction" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "Attachment_actionId_idx" ON "Attachment"("actionId");
