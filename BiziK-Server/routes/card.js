// Packages & Models Import
const express = require("express");
const joi = require("joi");
const { Card } = require("../models/Card");
const router = express.Router();
const _ = require("lodash");
const auth = require("../middlewares/auth");
const bizOnly = require("../middlewares/biz");

// Card Joi Validation Schema
const cardSchema = joi.object({
  business_name: joi.string().trim().required().min(2).max(120),
  business_desc: joi.string().trim().required().min(2).max(1000),
  business_adress: joi.string().trim().required().min(2).max(240),
  business_phone: joi
    .string()
    .trim()
    .required()
    .min(9)
    .max(10)
    .regex(/^0[2-9]\d{7,8}$/),
  // The website only shows pictures from these two (its Content-Security-Policy)
  business_image: joi
    .string()
    .trim()
    .required()
    .max(2000000)
    .regex(/^(data:image\/|https:\/\/)/i)
    .messages({
      "string.pattern.base": "The image must be a picture file or an https:// address",
    }),
});

// Random Card ID
const randomCardId = async () => {
  while (true) {
    let randomNum = _.random(1000, 999999);
    let card = await Card.findOne({ card_id: randomNum });
    if (!card) return randomNum;
  }
};

// Post Card in DB
router.post("/", auth, bizOnly, async (req, res) => {
  try {
    // Joi Validation
    const { error, value } = cardSchema.validate(req.body);
    if (error) return res.status(400).send(error.message);

    // Adding CardID + User_id
    let card = new Card(value);
    card.card_id = await randomCardId();
    card.user_id = req.payload._id;

    // Saving card in DB
    await card.save();
    res.status(201).send(card);
  } catch (error) {
    res.status(400).send("Error in adding card");
  }
});

// Find Cards of Specific User
router.get("/my-cards", auth, async (req, res) => {
  try {
    const myCards = await Card.find({ user_id: req.payload._id });
    res.status(200).send(myCards);
  } catch (error) {
    res.status(400).send("Error in find Cards");
  }
});

// Get Specific card of Specific User
router.get("/:id", auth, async (req, res) => {
  try {
    let card = await Card.findOne({
      _id: req.params.id,
      user_id: req.payload._id,
    });
    if (!card) return res.status(404).send("Card Was Not Found");
    res.status(200).send(card);
  } catch (error) {
    res.status(400).send(error.message);
  }
});

// Edit Card by ID
router.put("/:id", auth, bizOnly, async (req, res) => {
  try {
    const { error, value } = cardSchema.validate(req.body);
    if (error) return res.status(400).send(error.message);

    let card = await Card.findOneAndUpdate(
      { _id: req.params.id, user_id: req.payload._id },
      value,
      { returnDocument: "after" }
    );
    if (!card) return res.status(404).send("Card was not found");
    res.status(200).send(card);
  } catch (error) {
    res.status(400).send("Error in edit card");
  }
});

// Delete Card by Id
router.delete("/:id", auth, bizOnly, async (req, res) => {
  try {
    const card = await Card.findOneAndDelete({
      _id: req.params.id,
      user_id: req.payload._id,
    });
    if (!card) return res.status(404).send("Card was not found");
    res.status(200).send("Card was Removed");
  } catch (error) {
    res.status(400).send("Error in delete card");
  }
});

const PAGE_SIZE = 12;
const SEARCHED = ["business_name", "business_desc", "business_adress"];

// Find All Cards in DB (public directory; owner id is not exposed)
// ?q= searches; ?page= returns one page, with the number of matches in X-Total-Count.
// Without ?page every card is returned, so an older client keeps working.
router.get("/", async (req, res) => {
  try {
    const { q, page } = req.query;
    const filter = {};
    if (typeof q === "string" && q) {
      const match = new RegExp(_.escapeRegExp(q.slice(0, 100)), "i");
      filter.$or = SEARCHED.map((field) => ({ [field]: match }));
    }
    let query = Card.find(filter).select("-user_id -__v");
    if (page) {
      const number = Math.max(parseInt(page, 10) || 1, 1);
      query = query
        .sort({ _id: 1 })
        .skip((number - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE);
      res.set("X-Total-Count", String(await Card.countDocuments(filter)));
    }
    const cards = await query;
    res.status(200).send(cards);
  } catch (error) {
    res.status(400).send("Error in get Cards");
  }
});

module.exports = router;
