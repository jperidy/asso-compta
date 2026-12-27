-- AlterTable
ALTER TABLE "MailSender" ADD COLUMN "smtpPassword" TEXT NOT NULL DEFAULT '';
ALTER TABLE "MailSender" ADD COLUMN "restricted" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "MailSenderUser" (
    "senderId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,

    PRIMARY KEY ("senderId", "userId"),
    CONSTRAINT "MailSenderUser_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "MailSender" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MailSenderUser_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MailSenderUser_userId_idx" ON "MailSenderUser"("userId");
