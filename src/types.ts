export type DocCategory = 'applicant' | 'father' | 'mother';

export interface UploadedDoc {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  previewUrl: string;
  base64: string;
}

export type ApplicationStatus = 'draft' | 'submitted';
export type ApplicantGender = '' | 'পুরুষ' | 'মহিলা' | 'অন্যান্য';

export interface BirthApplicationFields {
  applicantNameBn: string;
  applicantNameEn: string;
  childOrder: string;
  applicantDob: string;
  applicantNid: string;
  applicantGender: ApplicantGender;
  fatherNameBn: string;
  fatherNameEn: string;
  fatherDob: string;
  fatherNid: string;
  fatherBrn: string;
  motherNameBn: string;
  motherNameEn: string;
  motherDob: string;
  motherNid: string;
  motherBrn: string;
  divisionBn: string;
  divisionEn: string;
  districtBn: string;
  districtEn: string;
  upazilaBn: string;
  upazilaEn: string;
  wardNo: string;
  unionBn: string;
  unionEn: string;
  postOfficeBn: string;
  postOfficeEn: string;
  postCode: string;
  villageBn: string;
  villageEn: string;
  houseRoadBn: string;
  houseRoadEn: string;
  notes: string;
}

export interface BirthApplicationRecord extends BirthApplicationFields {
  id: string;
  ownerId: string;
  status: ApplicationStatus;
  docCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export const EMPTY_FIELDS: BirthApplicationFields = {
  applicantNameBn: '',
  applicantNameEn: '',
  childOrder: '',
  applicantDob: '',
  applicantNid: '',
  applicantGender: '',
  fatherNameBn: '',
  fatherNameEn: '',
  fatherDob: '',
  fatherNid: '',
  fatherBrn: '',
  motherNameBn: '',
  motherNameEn: '',
  motherDob: '',
  motherNid: '',
  motherBrn: '',
  divisionBn: '',
  divisionEn: '',
  districtBn: '',
  districtEn: '',
  upazilaBn: '',
  upazilaEn: '',
  wardNo: '',
  unionBn: '',
  unionEn: '',
  postOfficeBn: '',
  postOfficeEn: '',
  postCode: '',
  villageBn: '',
  villageEn: '',
  houseRoadBn: '',
  houseRoadEn: '',
  notes: '',
};

// Volumetric maxLength bounds mirrored strictly from firebase-blueprint.json
export const FIELD_MAX_LENGTHS: Record<keyof BirthApplicationFields, number> = {
  applicantNameBn: 200,
  applicantNameEn: 200,
  childOrder: 50,
  applicantDob: 30,
  applicantNid: 30,
  applicantGender: 30,
  fatherNameBn: 200,
  fatherNameEn: 200,
  fatherDob: 30,
  fatherNid: 30,
  fatherBrn: 30,
  motherNameBn: 200,
  motherNameEn: 200,
  motherDob: 30,
  motherNid: 30,
  motherBrn: 30,
  divisionBn: 100,
  divisionEn: 100,
  districtBn: 100,
  districtEn: 100,
  upazilaBn: 100,
  upazilaEn: 100,
  wardNo: 30,
  unionBn: 150,
  unionEn: 150,
  postOfficeBn: 150,
  postOfficeEn: 150,
  postCode: 20,
  villageBn: 150,
  villageEn: 150,
  houseRoadBn: 200,
  houseRoadEn: 200,
  notes: 1000,
};

export function sanitizeFieldsForFirestore(fields: BirthApplicationFields): BirthApplicationFields {
  const gender: ApplicantGender =
    fields.applicantGender === 'পুরুষ' ||
    fields.applicantGender === 'মহিলা' ||
    fields.applicantGender === 'অন্যান্য'
      ? fields.applicantGender
      : '';

  return {
    applicantNameBn: fields.applicantNameBn.trim().slice(0, FIELD_MAX_LENGTHS.applicantNameBn),
    applicantNameEn: fields.applicantNameEn.trim().slice(0, FIELD_MAX_LENGTHS.applicantNameEn),
    childOrder: fields.childOrder.trim().slice(0, FIELD_MAX_LENGTHS.childOrder),
    applicantDob: fields.applicantDob.trim().slice(0, FIELD_MAX_LENGTHS.applicantDob),
    applicantNid: fields.applicantNid.trim().slice(0, FIELD_MAX_LENGTHS.applicantNid),
    applicantGender: gender,
    fatherNameBn: fields.fatherNameBn.trim().slice(0, FIELD_MAX_LENGTHS.fatherNameBn),
    fatherNameEn: fields.fatherNameEn.trim().slice(0, FIELD_MAX_LENGTHS.fatherNameEn),
    fatherDob: fields.fatherDob.trim().slice(0, FIELD_MAX_LENGTHS.fatherDob),
    fatherNid: fields.fatherNid.trim().slice(0, FIELD_MAX_LENGTHS.fatherNid),
    fatherBrn: fields.fatherBrn.trim().slice(0, FIELD_MAX_LENGTHS.fatherBrn),
    motherNameBn: fields.motherNameBn.trim().slice(0, FIELD_MAX_LENGTHS.motherNameBn),
    motherNameEn: fields.motherNameEn.trim().slice(0, FIELD_MAX_LENGTHS.motherNameEn),
    motherDob: fields.motherDob.trim().slice(0, FIELD_MAX_LENGTHS.motherDob),
    motherNid: fields.motherNid.trim().slice(0, FIELD_MAX_LENGTHS.motherNid),
    motherBrn: fields.motherBrn.trim().slice(0, FIELD_MAX_LENGTHS.motherBrn),
    divisionBn: fields.divisionBn.trim().slice(0, FIELD_MAX_LENGTHS.divisionBn),
    divisionEn: fields.divisionEn.trim().slice(0, FIELD_MAX_LENGTHS.divisionEn),
    districtBn: fields.districtBn.trim().slice(0, FIELD_MAX_LENGTHS.districtBn),
    districtEn: fields.districtEn.trim().slice(0, FIELD_MAX_LENGTHS.districtEn),
    upazilaBn: fields.upazilaBn.trim().slice(0, FIELD_MAX_LENGTHS.upazilaBn),
    upazilaEn: fields.upazilaEn.trim().slice(0, FIELD_MAX_LENGTHS.upazilaEn),
    wardNo: fields.wardNo.trim().slice(0, FIELD_MAX_LENGTHS.wardNo),
    unionBn: fields.unionBn.trim().slice(0, FIELD_MAX_LENGTHS.unionBn),
    unionEn: fields.unionEn.trim().slice(0, FIELD_MAX_LENGTHS.unionEn),
    postOfficeBn: fields.postOfficeBn.trim().slice(0, FIELD_MAX_LENGTHS.postOfficeBn),
    postOfficeEn: fields.postOfficeEn.trim().slice(0, FIELD_MAX_LENGTHS.postOfficeEn),
    postCode: fields.postCode.trim().slice(0, FIELD_MAX_LENGTHS.postCode),
    villageBn: fields.villageBn.trim().slice(0, FIELD_MAX_LENGTHS.villageBn),
    villageEn: fields.villageEn.trim().slice(0, FIELD_MAX_LENGTHS.villageEn),
    houseRoadBn: fields.houseRoadBn.trim().slice(0, FIELD_MAX_LENGTHS.houseRoadBn),
    houseRoadEn: fields.houseRoadEn.trim().slice(0, FIELD_MAX_LENGTHS.houseRoadEn),
    notes: fields.notes.trim().slice(0, FIELD_MAX_LENGTHS.notes),
  };
}
