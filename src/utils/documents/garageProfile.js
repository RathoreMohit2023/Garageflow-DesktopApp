import AsyncStorage from "../../firebase/AppStorage";

const parseJson = (raw) => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
};

export const resolveDocumentAdminEmail = async (currentUser) => {
  if (currentUser?.role === "admin" && currentUser?.email) {
    return String(currentUser.email).trim().toLowerCase();
  }

  const activeAdmin = await AsyncStorage.getItem("activeAdmin");
  return (
    activeAdmin ||
    currentUser?.adminEmail ||
    currentUser?.createdBy ||
    currentUser?.email ||
    ""
  )
    .toString()
    .trim()
    .toLowerCase();
};

export const loadGarageProfileForDocuments = async (currentUser) => {
  try {
    const adminEmail = await resolveDocumentAdminEmail(currentUser);
    if (!adminEmail) {
      return {
        name: "GarageFlow Workshop",
        gstNo: "",
        contact: "",
        email: "",
        address: "",
        logo: "",
        bankname: "",
        accountHolderName: "",
        accountNo: "",
        ifscCode: "",
        upiID: "",
      };
    }

    const garageRaw = await AsyncStorage.getItem(`garage_${adminEmail}`);
    const adminRaw =
      (await AsyncStorage.getItem(`admin_${adminEmail}`)) ||
      (await AsyncStorage.getItem("adminData"));
    const garage = parseJson(garageRaw) || {};
    const admin = parseJson(adminRaw) || {};

    return {
      name: garage.name || "GarageFlow Workshop",
      gstNo: garage.gstNo || "",
      contact: garage.contact || admin.phone || "",
      email: garage.email || admin.email || adminEmail,
      address: garage.address || "",
      logo: garage.logo || "",
      bankname: garage.bankname || "",
      accountHolderName: garage.accountHolderName || "",
      accountNo: garage.accountNo || "",
      ifscCode: garage.ifscCode || "",
      upiID: garage.upiID || "",
    };
  } catch (error) {
    console.log("loadGarageProfileForDocuments failed:", error);
    return {
      name: "GarageFlow Workshop",
      gstNo: "",
      contact: "",
      email: "",
      address: "",
      logo: "",
      bankname: "",
      accountHolderName: "",
      accountNo: "",
      ifscCode: "",
      upiID: "",
    };
  }
};
