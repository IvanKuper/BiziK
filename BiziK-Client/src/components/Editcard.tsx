import { FunctionComponent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { editCard, getCardById } from "../services/cardService";
import {
  errorMsg,
  getErrorMessage,
  successMsg,
} from "../services/feedbackService";
import CardForm from "./CardForm";
import Footer from "./Footer";
import Navbar from "./Navbar";
import WakingUp from "./WakingUp";
import { Card } from "../interfaces/Card";
import { Loader2, SquarePen } from "lucide-react";

interface EditcardProps {}

const Editcard: FunctionComponent<EditcardProps> = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [card, setCard] = useState<Card | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let isStale = false;
    // Back or Forward can lead straight from one card to another: never keep the old card in the form
    setCard(null);
    setLoadFailed(false);
    getCardById(id as string)
      .then(({ data }) => {
        if (isStale) return;
        // Only what the form edits; the server refuses anything else
        setCard({
          business_name: data.business_name,
          business_desc: data.business_desc,
          business_adress: data.business_adress,
          business_phone: data.business_phone,
          business_image: data.business_image,
        });
      })
      .catch((err) => {
        if (isStale) return;
        setLoadFailed(true);
        errorMsg(getErrorMessage(err, "Could not load the card."));
      });
    return () => {
      isStale = true;
    };
  }, [id]);

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h1 className="mb-6 flex items-center justify-center gap-2 text-center text-2xl font-bold text-slate-800 dark:text-slate-100">
            <SquarePen size={24} /> Edit BizCard
          </h1>
          {card ? (
            <CardForm
              initialValues={card}
              submitLabel="Edit Card"
              onSubmit={(changed, isOpen) =>
                editCard({ ...changed, _id: id })
                  .then(() => {
                    successMsg(`Done! ${changed.business_name} was saved`);
                    // Not when the owner has moved on: another card may be open
                    if (isOpen()) navigate("/my-cards");
                  })
                  .catch((err) => errorMsg(`${card.business_name}: ${getErrorMessage(err, "Could not update the card.")}`))
              }
            />
          ) : loadFailed ? (
            <p className="py-10 text-center text-slate-600 dark:text-slate-300">
              Could not load this card. Go back to My BizCards and try again.
            </p>
          ) : (
            <div className="flex flex-col items-center gap-3 py-10" role="status">
              <Loader2 className="animate-spin text-primary-600" size={28} aria-label="Loading the card" />
              <WakingUp />
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Editcard;
