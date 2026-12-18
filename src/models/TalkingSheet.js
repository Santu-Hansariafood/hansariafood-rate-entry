import mongoose from "mongoose";

const talkingSheetSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    mobile: { type: String, required: true },
    employeeName: { type: String, required: true },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ManageCompany",
      required: true,
    },
    company: { type: String, required: true },
    location: { type: String, required: true },
    commodity: { type: String, required: true },
  },
  { timestamps: true },
);

talkingSheetSchema.index(
  { date: 1, mobile: 1, companyId: 1, location: 1, commodity: 1 },
  { unique: true },
);

export default mongoose.models.TalkingSheet ||
  mongoose.model("TalkingSheet", talkingSheetSchema);
