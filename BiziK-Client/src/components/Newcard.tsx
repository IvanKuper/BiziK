import { FunctionComponent } from "react";
import Navbar from "./Navbar";
import { useNavigate } from "react-router-dom";
import { addCard } from "../services/cardService";
import {
  errorMsg,
  getErrorMessage,
  successMsg,
} from "../services/feedbackService";
import CardForm from "./CardForm";
import Footer from "./Footer";
import { IdCard } from "lucide-react";

interface NewcardProps {}

const initial = {
  business_name: "",
  business_desc: "",
  business_adress: "",
  business_phone: "",
  business_image: "",
};

const Newcard: FunctionComponent<NewcardProps> = () => {
  const navigate = useNavigate();
  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h1 className="mb-6 flex items-center justify-center gap-2 text-center text-2xl font-bold text-slate-800 dark:text-slate-100">
            <IdCard size={26} /> Create New BiziK Card
          </h1>
          <CardForm
            initialValues={initial}
            submitLabel="Create Card"
            onSubmit={(card, isOpen) =>
              addCard(card)
                .then(() => {
                  successMsg(`${card.business_name}: Card Added Successfully!`);
                  // Not when the owner has moved on: another card may be open
                  if (isOpen()) navigate("/my-cards");
                })
                .catch((err) => errorMsg(`${card.business_name}: ${getErrorMessage(err, "Could not add the card.")}`))
            }
          />
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Newcard;
