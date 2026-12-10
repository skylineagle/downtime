/// <reference path="../pb_data/types.d.ts" />
// Every user's email is visible to signed-in users (internal staff directory).
onRecordCreate((e) => {
  e.record.setEmailVisibility(true);
  e.next();
}, "users");

onRecordUpdate((e) => {
  e.record.setEmailVisibility(true);
  e.next();
}, "users");
