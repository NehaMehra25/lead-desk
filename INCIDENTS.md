\# Lead Desk - Bug Fixes



&#x20;1. Leads missing from daily digest



The digest was not including some leads created late at night because the date calculation was not handling IST correctly.



I updated the date calculation to use the previous IST calendar day.



Test added:

\- daily digest includes leads created late at night in IST

\- digest uses the previous IST calendar day after midnight



\## 2. Leads today counter resetting after restart



The counter was not using saved database records, so its value could be lost after restarting the server.



I changed it to calculate the count directly from the database using IST date boundaries.



Test added:

\- today counter remains correct after server restart



\## 3. Leads list loading slowly



The application was making repeated database queries to get owner details and note counts.



I changed the query to use LEFT JOIN and COUNT so that the required data is fetched in one query.



Test added:

\- leads list fetches note counts using one query



\## 4. Sales manager seeing Accounts leads



The access filter was not properly restricting managers to their own team.



I updated the leadScope function so managers can only see leads belonging to their assigned team.



Test added:

\- sales manager cannot see accounts team leads



\## 5. Notes missing after migration



The existing note data was not being copied correctly into the new content column.



I added a new migration to restore the old note content wherever the content column is empty.



Test added:

\- migration restores existing notes into content column



\## 6. Duplicate leads and emails



Repeated form submissions could create multiple leads and send duplicate thank-you emails.



I added submission ID handling, a unique database index and backend duplicate checks. I also added a submitting state to the enquiry form to prevent repeated clicks.



Test added:

\- duplicate submission creates only one lead and sends only one email



\## Test result



Run npm test.

