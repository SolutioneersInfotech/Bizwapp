"use client";

import React, { createContext, useContext, useState } from "react";

interface SidebarContextValue {
  state: { isOpen: boolean };
  setState: React.Dispatch<React.SetStateAction<{ isOpen: boolean }>>;
  openMobile?: boolean;
  setOpenMobile?: (open: boolean) => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export const SidebarProvider = ({ children }: { children: React.ReactNode }) => {
  const [state, setState] = useState({ isOpen: true });

  return (
    <SidebarContext.Provider value={{ state, setState }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const useSidebar = () => {
    const context = useContext(SidebarContext);
    if (!context) {
      throw new Error("useSidebar must be used within a SidebarProvider.");
    }
    return context;
  };