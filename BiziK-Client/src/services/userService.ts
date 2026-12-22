import axios from "axios";
import jwt_decode from "jwt-decode";
import { User } from "../interfaces/User";

const api: string = import.meta.env.REACT_APP_API || "";

// Add New User
export const signup = (newUser: User): Promise<any> => {
  return axios.post(`${api}register`, newUser);
};

// Signin
export const signin = (values: User): Promise<any> => {
  return axios.post(`${api}login`, values);
};

// Get User Details
export const getUser = (): Promise<any> => {
  return axios.get(`${api}profile`, {
    headers: {
      Authorization: `Bearer ${sessionStorage.getItem("token")}`,
    },
  });
};

// What the saved token says; nothing when it is missing, broken or expired
const readToken = (): any => {
  try {
    const payload: any = jwt_decode(sessionStorage.getItem("token") || "");
    return payload.exp * 1000 < Date.now() ? null : payload;
  } catch {
    return null;
  }
};

export const isSignedIn = () => Boolean(readToken());

// Get "Biz" payload from token
export const getBiz = () => Boolean(readToken()?.biz);

// The free server sleeps when idle, so it is woken while the visitor is still reading the first page
export const wakeServer = () => axios.get(`${api}health`).catch(() => {});
