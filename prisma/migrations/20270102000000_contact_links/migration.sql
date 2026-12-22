-- A funder and a loan may point to the organisation as a contact; every existing row keeps its text and gets no contact
ALTER TABLE "Funder" ADD COLUMN "contactId" INTEGER REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Loan" ADD COLUMN "contactId" INTEGER REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
