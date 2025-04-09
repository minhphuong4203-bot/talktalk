// otpStore.ts


type OtpEntry = {
    otp: string;
    expiresAt: Date;
  };
  
  const otpStore = new Map<string, OtpEntry>();
  
  export const saveOtp = (email: string, otp: string, ttlMinutes = 15) => {
    otpStore.set(email, {
      otp,
      expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
    });
  };
  
  export const verifyOtp = (email: string, otp: string) => {
    const entry = otpStore.get(email);
    if (!entry) return false;
    if (new Date() > entry.expiresAt) {
      otpStore.delete(email);
      return false;
    }
    if (entry.otp !== otp) return false;
    
    otpStore.delete(email); // Xác thực xong thì xóa
    return true;
  };
  

  export const generateOtp = () => {
    return Math.floor(100000 + Math.random() * 900000).toString(); // random 6 chữ số
  }
  