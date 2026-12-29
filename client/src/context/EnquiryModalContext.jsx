import React, { createContext, useContext, useState } from 'react';

const EnquiryModalContext = createContext(null);

export const EnquiryModalProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [stock, setStock] = useState(null);
  const [enquiryType, setEnquiryType] = useState('BUY'); // 'BUY' or 'SELL'
  const [onSuccessCallback, setOnSuccessCallback] = useState(null);

  const openEnquiry = (stockData, type = 'BUY', callback = null) => {
    setStock(stockData);
    setEnquiryType(type);
    setOnSuccessCallback(() => callback);
    setIsOpen(true);
  };

  const closeEnquiry = () => {
    setIsOpen(false);
    setStock(null);
  };

  return (
    <EnquiryModalContext.Provider value={{ isOpen, stock, enquiryType, openEnquiry, closeEnquiry, onSuccessCallback }}>
      {children}
    </EnquiryModalContext.Provider>
  );
};

export const useEnquiryModal = () => {
  const context = useContext(EnquiryModalContext);
  if (!context) {
    throw new Error('useEnquiryModal must be used within an EnquiryModalProvider');
  }
  return context;
};
