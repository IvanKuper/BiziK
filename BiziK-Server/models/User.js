const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    minlength: 6,
    maxlength: 1024,
  },
  password: {
    type: String,
    required: true,
    minlength: 8,
    maxlength: 1024,
  },
  biz: {
    type: Boolean,
    required: true,
  },
});

// Emails are stored in lower case, but older accounts may have capitals: exact spelling first, then any.
// shortcut: the second search reads all users; add an index with this collation when there are thousands.
userSchema.statics.findByEmail = async function (email) {
  return (
    (await this.findOne({ email })) ||
    this.findOne({ email }).collation({ locale: "en", strength: 2 })
  );
};

const User = mongoose.model("users", userSchema);
module.exports = { User };
