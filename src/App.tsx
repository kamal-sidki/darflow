import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router";
import { MotionConfig } from "motion/react";
import AppLayout from "./layouts/AppLayout";
import { HouseholdProvider } from "./hooks/household";
import Home from "./pages/Home";
import Shopping from "./features/shopping/Shopping";
import BringHome from "./features/bring-home/BringHome";
import Meals from "./features/meals/Meals";
import Reminders from "./features/reminders/Reminders";
import Settings from "./pages/Settings";

export default function App() {
  const Router = import.meta.env.BASE_URL === "/" ? BrowserRouter : HashRouter;
  return <MotionConfig reducedMotion="user">
    <HouseholdProvider>
      <Router>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Home />} />
            <Route path="courses" element={<Shopping />} />
            <Route path="a-ramener" element={<BringHome />} />
            <Route path="repas" element={<Meals />} />
            <Route path="rappels" element={<Reminders />} />
            <Route path="parametres" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Router>
    </HouseholdProvider>
  </MotionConfig>;
}
