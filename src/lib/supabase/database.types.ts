export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      checklist_mau: {
        Row: {
          bat_buoc: boolean
          chi_nhanh_id: string
          do_bang: string | null
          gio: string
          han_gio: string | null
          hoat_dong: boolean
          id: string
          nguon: string | null
          noi_dung: string
          sua_boi: string | null
          sua_luc: string
          tan_suat: string
          thu_tu: number
          tu_do_so_lieu: boolean
          vai: string
        }
        Insert: {
          bat_buoc?: boolean
          chi_nhanh_id: string
          do_bang?: string | null
          gio?: string
          han_gio?: string | null
          hoat_dong?: boolean
          id?: string
          nguon?: string | null
          noi_dung: string
          sua_boi?: string | null
          sua_luc?: string
          tan_suat?: string
          thu_tu: number
          tu_do_so_lieu?: boolean
          vai: string
        }
        Update: {
          bat_buoc?: boolean
          chi_nhanh_id?: string
          do_bang?: string | null
          gio?: string
          han_gio?: string | null
          hoat_dong?: boolean
          id?: string
          nguon?: string | null
          noi_dung?: string
          sua_boi?: string | null
          sua_luc?: string
          tan_suat?: string
          thu_tu?: number
          tu_do_so_lieu?: boolean
          vai?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_mau_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_mau_sua_boi_fkey"
            columns: ["sua_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_tick: {
        Row: {
          luc_tick: string
          muc_id: string
          ngay: string
          nhan_vien_id: string
        }
        Insert: {
          luc_tick?: string
          muc_id: string
          ngay: string
          nhan_vien_id: string
        }
        Update: {
          luc_tick?: string
          muc_id?: string
          ngay?: string
          nhan_vien_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_tick_muc_id_fkey"
            columns: ["muc_id"]
            isOneToOne: false
            referencedRelation: "checklist_mau"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_tick_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      chi_so_goi: {
        Row: {
          ap_dung: string | null
          chi_so_phan_mem: string | null
          chi_tieu_mac_dinh: string | null
          dinh_nghia: string | null
          ma: string
          nguon: string | null
          sua_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          ap_dung?: string | null
          chi_so_phan_mem?: string | null
          chi_tieu_mac_dinh?: string | null
          dinh_nghia?: string | null
          ma: string
          nguon?: string | null
          sua_luc?: string
          ten: string
          thu_tu: number
        }
        Update: {
          ap_dung?: string | null
          chi_so_phan_mem?: string | null
          chi_tieu_mac_dinh?: string | null
          dinh_nghia?: string | null
          ma?: string
          nguon?: string | null
          sua_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      ctv_ma_xac_thuc: {
        Row: {
          id: string
          muc_dich: string
          sdt: string
          email: string | null
          doi_tac_id: string | null
          ma_bam: string
          du_lieu: Json
          ip_bam: string | null
          co_gui: boolean
          so_lan: number
          het_han: string
          huy: boolean
          da_dung: string | null
          da_dang_ky: boolean
          tao_luc: string
        }
        Insert: {
          id?: string
          muc_dich: string
          sdt: string
          email?: string | null
          doi_tac_id?: string | null
          ma_bam: string
          du_lieu?: Json
          ip_bam?: string | null
          co_gui?: boolean
          so_lan?: number
          het_han: string
          huy?: boolean
          da_dung?: string | null
          da_dang_ky?: boolean
          tao_luc?: string
        }
        Update: {
          id?: string
          muc_dich?: string
          sdt?: string
          email?: string | null
          doi_tac_id?: string | null
          ma_bam?: string
          du_lieu?: Json
          ip_bam?: string | null
          co_gui?: boolean
          so_lan?: number
          het_han?: string
          huy?: boolean
          da_dung?: string | null
          da_dang_ky?: boolean
          tao_luc?: string
        }
        Relationships: []
      }
      ctv_thu: {
        Row: {
          id: string
          doi_tac_id: string | null
          loai: string
          den: string | null
          du_lieu: Json
          trang_thai: string
          ly_do: string | null
          khoa_trung: string | null
          so_lan_gui: number
          tao_luc: string
          gui_luc: string | null
        }
        Insert: {
          id?: string
          doi_tac_id?: string | null
          loai: string
          den?: string | null
          du_lieu?: Json
          trang_thai?: string
          ly_do?: string | null
          khoa_trung?: string | null
          so_lan_gui?: number
          tao_luc?: string
          gui_luc?: string | null
        }
        Update: {
          id?: string
          doi_tac_id?: string | null
          loai?: string
          den?: string | null
          du_lieu?: Json
          trang_thai?: string
          ly_do?: string | null
          khoa_trung?: string | null
          so_lan_gui?: number
          tao_luc?: string
          gui_luc?: string | null
        }
        Relationships: []
      }
      ctv_khieu_nai: {
        Row: {
          id: string
          ma: string
          doi_tac_id: string
          ky_tu: string
          ky_den: string
          ma_hd: string | null
          noi_dung: string
          trang_thai: string
          phan_hoi: string | null
          xu_ly_boi: string | null
          xu_ly_luc: string | null
          tao_luc: string
        }
        Insert: {
          id?: string
          ma: string
          doi_tac_id: string
          ky_tu: string
          ky_den: string
          ma_hd?: string | null
          noi_dung: string
          trang_thai?: string
          phan_hoi?: string | null
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
          tao_luc?: string
        }
        Update: {
          id?: string
          ma?: string
          doi_tac_id?: string
          ky_tu?: string
          ky_den?: string
          ma_hd?: string | null
          noi_dung?: string
          trang_thai?: string
          phan_hoi?: string | null
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      goi_nhap_tay: {
        Row: {
          chi_so: string
          ghi_chu: string | null
          ngay: string
          nhan_vien_id: string
          nhap_boi: string
          nhap_luc: string
          so_luong: number
        }
        Insert: {
          chi_so: string
          ghi_chu?: string | null
          ngay: string
          nhan_vien_id: string
          nhap_boi: string
          nhap_luc?: string
          so_luong: number
        }
        Update: {
          chi_so?: string
          ghi_chu?: string | null
          ngay?: string
          nhan_vien_id?: string
          nhap_boi?: string
          nhap_luc?: string
          so_luong?: number
        }
        Relationships: [
          {
            foreignKeyName: "goi_nhap_tay_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goi_nhap_tay_nhap_boi_fkey"
            columns: ["nhap_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      mo_ta_cong_viec: {
        Row: {
          bao_cao_cho: string | null
          chi_nhanh_id: string
          chuc_danh: string
          hoat_dong: boolean
          id: string
          kpi: Json
          ma: string
          muc_dich: string | null
          nguon: string | null
          nhiem_vu: Json
          quyen_han: Json
          sua_boi: string | null
          sua_luc: string
          trang_thai: string
        }
        Insert: {
          bao_cao_cho?: string | null
          chi_nhanh_id: string
          chuc_danh: string
          hoat_dong?: boolean
          id?: string
          kpi?: Json
          ma: string
          muc_dich?: string | null
          nguon?: string | null
          nhiem_vu?: Json
          quyen_han?: Json
          sua_boi?: string | null
          sua_luc?: string
          trang_thai?: string
        }
        Update: {
          bao_cao_cho?: string | null
          chi_nhanh_id?: string
          chuc_danh?: string
          hoat_dong?: boolean
          id?: string
          kpi?: Json
          ma?: string
          muc_dich?: string | null
          nguon?: string | null
          nhiem_vu?: Json
          quyen_han?: Json
          sua_boi?: string | null
          sua_luc?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "mo_ta_cong_viec_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mo_ta_cong_viec_sua_boi_fkey"
            columns: ["sua_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      yeu_cau_rut_hh: {
        Row: {
          id: string
          ma: string
          doi_tac_id: string
          so_tien: number
          hinh_thuc: string
          ngan_hang: string | null
          so_tk: string | null
          ten_chu_tk: string | null
          ghi_chu: string | null
          trang_thai: string
          ly_do_tu_choi: string | null
          tao_boi: string | null
          tu_cong_ctv: boolean
          tao_luc: string
          duyet_boi: string | null
          duyet_luc: string | null
          chi_boi: string | null
          chi_luc: string | null
          so_quy_id: string | null
          tu_choi_boi: string | null
          tu_choi_luc: string | null
        }
        Insert: {
          id?: string
          ma: string
          doi_tac_id: string
          so_tien: number
          hinh_thuc: string
          ngan_hang?: string | null
          so_tk?: string | null
          ten_chu_tk?: string | null
          ghi_chu?: string | null
          trang_thai?: string
          ly_do_tu_choi?: string | null
          tao_boi: string | null
          tu_cong_ctv: boolean
          tao_luc?: string
          duyet_boi?: string | null
          duyet_luc?: string | null
          chi_boi?: string | null
          chi_luc?: string | null
          so_quy_id?: string | null
          tu_choi_boi?: string | null
          tu_choi_luc?: string | null
        }
        Update: {
          id?: string
          ma?: string
          doi_tac_id?: string
          so_tien?: number
          hinh_thuc?: string
          ngan_hang?: string | null
          so_tk?: string | null
          ten_chu_tk?: string | null
          ghi_chu?: string | null
          trang_thai?: string
          ly_do_tu_choi?: string | null
          tao_boi?: string | null
          tu_cong_ctv?: boolean
          tao_luc?: string
          duyet_boi?: string | null
          duyet_luc?: string | null
          chi_boi?: string | null
          chi_luc?: string | null
          so_quy_id?: string | null
          tu_choi_boi?: string | null
          tu_choi_luc?: string | null
        }
        Relationships: []
      }
      but_toan_hh_gt: {
        Row: {
          id: string
          doi_tac_id: string
          hoa_don_id: string
          ma_hd: string | null
          ngay_hd: string
          chi_nhanh_id: string | null
          muc_loai: string
          muc_id: string | null
          ten_muc: string | null
          loai: string
          doanh_so: number
          kieu: string | null
          gia_tri: number | null
          so_tien: number
          ghi_luc: string
        }
        Insert: {
          id?: string
          doi_tac_id: string
          hoa_don_id: string
          ma_hd?: string | null
          ngay_hd: string
          chi_nhanh_id?: string | null
          muc_loai: string
          muc_id?: string | null
          ten_muc?: string | null
          loai: string
          doanh_so: number
          kieu?: string | null
          gia_tri?: number | null
          so_tien: number
          ghi_luc?: string
        }
        Update: {
          id?: string
          doi_tac_id?: string
          hoa_don_id?: string
          ma_hd?: string | null
          ngay_hd?: string
          chi_nhanh_id?: string | null
          muc_loai?: string
          muc_id?: string | null
          ten_muc?: string | null
          loai?: string
          doanh_so?: number
          kieu?: string | null
          gia_tri?: number | null
          so_tien?: number
          ghi_luc?: string
        }
        Relationships: []
      }
      luot_ghe_ref: {
        Row: {
          doi_tac_id: string
          ngay: string
          ip_bam: string
        }
        Insert: {
          doi_tac_id: string
          ngay: string
          ip_bam: string
        }
        Update: {
          doi_tac_id?: string
          ngay?: string
          ip_bam?: string
        }
        Relationships: []
      }
      doi_tac_hh_muc: {
        Row: {
          doi_tac_id: string
          loai: string
          muc_id: string
          kieu: string
          gia_tri: number
          nguoi_id: string | null
          cap_nhat_luc: string
        }
        Insert: {
          doi_tac_id: string
          loai: string
          muc_id: string
          kieu: string
          gia_tri: number
          nguoi_id?: string | null
          cap_nhat_luc?: string
        }
        Update: {
          doi_tac_id?: string
          loai?: string
          muc_id?: string
          kieu?: string
          gia_tri?: number
          nguoi_id?: string | null
          cap_nhat_luc?: string
        }
        Relationships: []
      }
      doi_tac_ref_cu: {
        Row: {
          id: string
          doi_tac_id: string
          ma_ref: string
          het_han_luc: string
          tao_luc: string
        }
        Insert: {
          id?: string
          doi_tac_id: string
          ma_ref: string
          het_han_luc: string
          tao_luc?: string
        }
        Update: {
          id?: string
          doi_tac_id?: string
          ma_ref?: string
          het_han_luc?: string
          tao_luc?: string
        }
        Relationships: []
      }
      don_nhap: {
        Row: {
          cap_nhat_luc: string
          chi_nhanh_id: string
          dong: Json
          id: string
          khach_id: string | null
          nguoi_lap_id: string
          tao_luc: string
          tieu_de: string | null
        }
        Insert: {
          cap_nhat_luc?: string
          chi_nhanh_id: string
          dong?: Json
          id?: string
          khach_id?: string | null
          nguoi_lap_id: string
          tao_luc?: string
          tieu_de?: string | null
        }
        Update: {
          cap_nhat_luc?: string
          chi_nhanh_id?: string
          dong?: Json
          id?: string
          khach_id?: string | null
          nguoi_lap_id?: string
          tao_luc?: string
          tieu_de?: string | null
        }
        Relationships: []
      }
      khoa_api_ngoai: {
        Row: { bat: boolean; dung_lan_cuoi: string | null; hash: string; id: string; pham_vi: string[]; tao_luc: string; ten: string }
        Insert: { bat?: boolean; dung_lan_cuoi?: string | null; hash: string; id?: string; pham_vi?: string[]; tao_luc?: string; ten: string }
        Update: { bat?: boolean; dung_lan_cuoi?: string | null; hash?: string; id?: string; pham_vi?: string[]; tao_luc?: string; ten?: string }
        Relationships: []
      }
      hoa_don_vat_bo_sung: {
        Row: {
          chenh: number
          chi_nhanh_id: string
          hoa_don_id: string
          id: string
          ky_hieu: string | null
          ly_do: string
          ngay: string
          nguoi_id: string
          so_chung_tu: string | null
          tao_luc: string
        }
        Insert: {
          chenh: number
          chi_nhanh_id: string
          hoa_don_id: string
          id?: string
          ky_hieu?: string | null
          ly_do: string
          ngay: string
          nguoi_id: string
          so_chung_tu?: string | null
          tao_luc?: string
        }
        Update: {
          chenh?: number
          chi_nhanh_id?: string
          hoa_don_id?: string
          id?: string
          ky_hieu?: string | null
          ly_do?: string
          ngay?: string
          nguoi_id?: string
          so_chung_tu?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      hoa_don_xuat_dong: {
        Row: {
          hoa_don_dong_id: string
          sua_boi: string | null
          sua_luc: string
          ten_xuat: string
        }
        Insert: {
          hoa_don_dong_id: string
          sua_boi?: string | null
          sua_luc?: string
          ten_xuat: string
        }
        Update: {
          hoa_don_dong_id?: string
          sua_boi?: string | null
          sua_luc?: string
          ten_xuat?: string
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_xuat_dong_hoa_don_dong_id_fkey"
            columns: ["hoa_don_dong_id"]
            isOneToOne: true
            referencedRelation: "hoa_don_dong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_xuat_dong_sua_boi_fkey"
            columns: ["sua_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      hddt_day_so: {
        Row: {
          ky_hieu: string
          ma_so_thue: string
          mau_so: string
          so_cuoi: number
        }
        Insert: {
          ky_hieu: string
          ma_so_thue: string
          mau_so: string
          so_cuoi?: number
        }
        Update: {
          ky_hieu?: string
          ma_so_thue?: string
          mau_so?: string
          so_cuoi?: number
        }
        Relationships: []
      }
      hddt_nguoi_ban: {
        Row: {
          chi_nhanh_id: string
          dia_chi: string | null
          dien_thoai: string | null
          email: string | null
          ky_hieu: string | null
          ma_so_thue: string | null
          mau_so: string
          ngan_hang: string | null
          so_tai_khoan: string | null
          sua_boi: string | null
          sua_luc: string
          ten_don_vi: string | null
          thue_suat: string
        }
        Insert: {
          chi_nhanh_id: string
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          ky_hieu?: string | null
          ma_so_thue?: string | null
          mau_so?: string
          ngan_hang?: string | null
          so_tai_khoan?: string | null
          sua_boi?: string | null
          sua_luc?: string
          ten_don_vi?: string | null
          thue_suat?: string
        }
        Update: {
          chi_nhanh_id?: string
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          ky_hieu?: string | null
          ma_so_thue?: string | null
          mau_so?: string
          ngan_hang?: string | null
          so_tai_khoan?: string | null
          sua_boi?: string | null
          sua_luc?: string
          ten_don_vi?: string | null
          thue_suat?: string
        }
        Relationships: []
      }
      hoa_don_gtgt: {
        Row: {
          chi_nhanh_id: string | null
          hoa_don_id: string | null
          huy_boi: string | null
          huy_luc: string | null
          id: string
          ky_hieu: string
          ly_do_huy: string | null
          ma_hoa_don: string
          ma_so_thue_ban: string
          mau_so: string
          ngay_lap: string
          nguoi_ban: Json
          nguoi_xuat: string | null
          noi_dung: Json
          so: number
          trang_thai: string
          xml: string | null
          xuat_luc: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          hoa_don_id?: string | null
          huy_boi?: string | null
          huy_luc?: string | null
          id?: string
          ky_hieu: string
          ly_do_huy?: string | null
          ma_hoa_don: string
          ma_so_thue_ban: string
          mau_so: string
          ngay_lap: string
          nguoi_ban: Json
          nguoi_xuat?: string | null
          noi_dung: Json
          so: number
          trang_thai?: string
          xml?: string | null
          xuat_luc?: string
        }
        Update: {
          chi_nhanh_id?: string | null
          hoa_don_id?: string | null
          huy_boi?: string | null
          huy_luc?: string | null
          id?: string
          ky_hieu?: string
          ly_do_huy?: string | null
          ma_hoa_don?: string
          ma_so_thue_ban?: string
          mau_so?: string
          ngay_lap?: string
          nguoi_ban?: Json
          nguoi_xuat?: string | null
          noi_dung?: Json
          so?: number
          trang_thai?: string
          xml?: string | null
          xuat_luc?: string
        }
        Relationships: []
      }
      hoa_don_gtgt_nhap: {
        Row: {
          cccd: string | null
          dia_chi: string | null
          dien_thoai: string | null
          email: string | null
          ghi_chu: string | null
          hinh_thuc_tt: string | null
          ho_ten_nguoi_mua: string | null
          hoa_don_id: string
          loai_nguoi_mua: string
          ma_so_thue: string | null
          sua_boi: string | null
          sua_luc: string
          ten_don_vi: string | null
          thue_suat: string | null
        }
        Insert: {
          cccd?: string | null
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          ghi_chu?: string | null
          hinh_thuc_tt?: string | null
          ho_ten_nguoi_mua?: string | null
          hoa_don_id: string
          loai_nguoi_mua?: string
          ma_so_thue?: string | null
          sua_boi?: string | null
          sua_luc?: string
          ten_don_vi?: string | null
          thue_suat?: string | null
        }
        Update: {
          cccd?: string | null
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          ghi_chu?: string | null
          hinh_thuc_tt?: string | null
          ho_ten_nguoi_mua?: string | null
          hoa_don_id?: string
          loai_nguoi_mua?: string
          ma_so_thue?: string | null
          sua_boi?: string | null
          sua_luc?: string
          ten_don_vi?: string | null
          thue_suat?: string | null
        }
        Relationships: []
      }
      hoa_don_xuat_tuy_chinh: {
        Row: {
          dia_chi: string | null
          hoa_don_id: string
          ma_so_thue: string | null
          sua_boi: string | null
          sua_luc: string
          ten_nguoi_mua: string | null
        }
        Insert: {
          dia_chi?: string | null
          hoa_don_id: string
          ma_so_thue?: string | null
          sua_boi?: string | null
          sua_luc?: string
          ten_nguoi_mua?: string | null
        }
        Update: {
          dia_chi?: string | null
          hoa_don_id?: string
          ma_so_thue?: string | null
          sua_boi?: string | null
          sua_luc?: string
          ten_nguoi_mua?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_xuat_tuy_chinh_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: true
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_xuat_tuy_chinh_sua_boi_fkey"
            columns: ["sua_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      hop_thu_hoi_thoai: {
        Row: {
          lead_id: string | null
          nguon: string | null
          sdt: string | null
          chi_nhanh_id: string | null
          chua_doc: number
          id: string
          kenh: string
          khach_id: string | null
          ma_ngoai: string
          tao_luc: string
          ten_khach: string | null
          tin_cuoi: string | null
          tin_cuoi_luc: string | null
        }
        Insert: {
          lead_id?: string | null
          nguon?: string | null
          sdt?: string | null
          chi_nhanh_id?: string | null
          chua_doc?: number
          id?: string
          kenh: string
          khach_id?: string | null
          ma_ngoai: string
          tao_luc?: string
          ten_khach?: string | null
          tin_cuoi?: string | null
          tin_cuoi_luc?: string | null
        }
        Update: {
          lead_id?: string | null
          nguon?: string | null
          sdt?: string | null
          chi_nhanh_id?: string | null
          chua_doc?: number
          id?: string
          kenh?: string
          khach_id?: string | null
          ma_ngoai?: string
          tao_luc?: string
          ten_khach?: string | null
          tin_cuoi?: string | null
          tin_cuoi_luc?: string | null
        }
        Relationships: []
      }
      hop_thu_tin: {
        Row: {
          ma_ngoai: string | null
          hoi_thoai_id: string
          huong: string
          id: string
          nguoi_id: string | null
          noi_dung: string
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          ma_ngoai?: string | null
          hoi_thoai_id: string
          huong: string
          id?: string
          nguoi_id?: string | null
          noi_dung: string
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          ma_ngoai?: string | null
          hoi_thoai_id?: string
          huong?: string
          id?: string
          nguoi_id?: string | null
          noi_dung?: string
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: []
      }
      ket_noi_ben_thu_ba: {
        Row: {
          cau_hinh_ma_hoa: string
          kenh: string
          nguoi_id: string | null
          sua_luc: string
          ten_hien_thi: string | null
          trang_thai: string
        }
        Insert: {
          cau_hinh_ma_hoa: string
          kenh: string
          nguoi_id?: string | null
          sua_luc?: string
          ten_hien_thi?: string | null
          trang_thai?: string
        }
        Update: {
          cau_hinh_ma_hoa?: string
          kenh?: string
          nguoi_id?: string | null
          sua_luc?: string
          ten_hien_thi?: string | null
          trang_thai?: string
        }
        Relationships: []
      }
      ton_muc_chi_nhanh: {
        Row: {
          chi_nhanh_id: string
          san_pham_id: string
          ton_toi_da: number | null
          ton_toi_thieu: number | null
        }
        Insert: {
          chi_nhanh_id: string
          san_pham_id: string
          ton_toi_da?: number | null
          ton_toi_thieu?: number | null
        }
        Update: {
          chi_nhanh_id?: string
          san_pham_id?: string
          ton_toi_da?: number | null
          ton_toi_thieu?: number | null
        }
        Relationships: []
      }
      tin_nhan_hang_doi: {
        Row: {
          chi_nhanh_id: string | null
          den_so_dien_thoai: string
          gui_luc: string | null
          id: string
          kenh: string
          khach_id: string | null
          loi: string | null
          mau_ma: string | null
          nguoi_tao_id: string | null
          noi_dung: string
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          den_so_dien_thoai: string
          gui_luc?: string | null
          id?: string
          kenh: string
          khach_id?: string | null
          loi?: string | null
          mau_ma?: string | null
          nguoi_tao_id?: string | null
          noi_dung: string
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          chi_nhanh_id?: string | null
          den_so_dien_thoai?: string
          gui_luc?: string | null
          id?: string
          kenh?: string
          khach_id?: string | null
          loi?: string | null
          mau_ma?: string | null
          nguoi_tao_id?: string | null
          noi_dung?: string
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: []
      }
      tin_nhan_mau: {
        Row: {
          bat: boolean
          kenh: string
          ma: string
          noi_dung: string
          sua_luc: string
          ten: string
        }
        Insert: {
          bat?: boolean
          kenh?: string
          ma: string
          noi_dung: string
          sua_luc?: string
          ten: string
        }
        Update: {
          bat?: boolean
          kenh?: string
          ma?: string
          noi_dung?: string
          sua_luc?: string
          ten?: string
        }
        Relationships: []
      }
      thu_ket_noi: {
        Row: {
          email: string
          id: boolean
          mat_khau_ma_hoa: string
          nguoi_id: string | null
          sua_luc: string
        }
        Insert: {
          email: string
          id?: boolean
          mat_khau_ma_hoa: string
          nguoi_id?: string | null
          sua_luc?: string
        }
        Update: {
          email?: string
          id?: boolean
          mat_khau_ma_hoa?: string
          nguoi_id?: string | null
          sua_luc?: string
        }
        Relationships: []
      }
      tuyen_dung_hang_doi_thu: {
        Row: {
          den_email: string
          gui_luc: string | null
          id: string
          loi: string | null
          mau_ma: string
          nguoi_tao_id: string | null
          noi_dung: string
          tao_luc: string
          tieu_de: string
          trang_thai: string
          ung_vien_id: string | null
        }
        Insert: {
          den_email: string
          gui_luc?: string | null
          id?: string
          loi?: string | null
          mau_ma: string
          nguoi_tao_id?: string | null
          noi_dung: string
          tao_luc?: string
          tieu_de: string
          trang_thai?: string
          ung_vien_id?: string | null
        }
        Update: {
          den_email?: string
          gui_luc?: string | null
          id?: string
          loi?: string | null
          mau_ma?: string
          nguoi_tao_id?: string | null
          noi_dung?: string
          tao_luc?: string
          tieu_de?: string
          trang_thai?: string
          ung_vien_id?: string | null
        }
        Relationships: []
      }
      tuyen_dung_mau_thu: {
        Row: {
          buoc: string
          hoat_dong: boolean
          ma: string
          noi_dung: string
          sua_luc: string
          ten: string
          tieu_de: string
          tu_gui: boolean
        }
        Insert: {
          buoc: string
          hoat_dong?: boolean
          ma: string
          noi_dung: string
          sua_luc?: string
          ten: string
          tieu_de: string
          tu_gui?: boolean
        }
        Update: {
          buoc?: string
          hoat_dong?: boolean
          ma?: string
          noi_dung?: string
          sua_luc?: string
          ten?: string
          tieu_de?: string
          tu_gui?: boolean
        }
        Relationships: []
      }
      ban_giao_muc: {
        Row: {
          hoat_dong: boolean
          id: string
          ten: string
          thu_tu: number
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      ban_giao_tien_do: {
        Row: {
          ghi_chu: string | null
          muc_id: string
          nghi_viec_id: string
          nguoi_id: string | null
          xong_luc: string
        }
        Insert: {
          ghi_chu?: string | null
          muc_id: string
          nghi_viec_id: string
          nguoi_id?: string | null
          xong_luc?: string
        }
        Update: {
          ghi_chu?: string | null
          muc_id?: string
          nghi_viec_id?: string
          nguoi_id?: string | null
          xong_luc?: string
        }
        Relationships: []
      }
      cap_bac: {
        Row: {
          bac: number
          dieu_kien: string | null
          hoat_dong: boolean
          id: string
          luong_den: number | null
          luong_tu: number | null
          ma: string
          tao_luc: string
          ten: string
        }
        Insert: {
          bac: number
          dieu_kien?: string | null
          hoat_dong?: boolean
          id?: string
          luong_den?: number | null
          luong_tu?: number | null
          ma: string
          tao_luc?: string
          ten: string
        }
        Update: {
          bac?: number
          dieu_kien?: string | null
          hoat_dong?: boolean
          id?: string
          luong_den?: number | null
          luong_tu?: number | null
          ma?: string
          tao_luc?: string
          ten?: string
        }
        Relationships: []
      }
      chot_nghi_viec: {
        Row: {
          bhxh_chot_den: string | null
          chot_boi_id: string | null
          chot_luc: string | null
          cong_den_ngay: string | null
          ghi_chu: string | null
          luong_con_lai: number | null
          nghi_viec_id: string
          tien_phep_con: number | null
        }
        Insert: {
          bhxh_chot_den?: string | null
          chot_boi_id?: string | null
          chot_luc?: string | null
          cong_den_ngay?: string | null
          ghi_chu?: string | null
          luong_con_lai?: number | null
          nghi_viec_id: string
          tien_phep_con?: number | null
        }
        Update: {
          bhxh_chot_den?: string | null
          chot_boi_id?: string | null
          chot_luc?: string | null
          cong_den_ngay?: string | null
          ghi_chu?: string | null
          luong_con_lai?: number | null
          nghi_viec_id?: string
          tien_phep_con?: number | null
        }
        Relationships: []
      }
      dao_tao_ket_qua: {
        Row: {
          diem: number | null
          ghi_chu: string | null
          id: string
          khoa_id: string
          ngay_hoc: string | null
          nhan_vien_id: string
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          diem?: number | null
          ghi_chu?: string | null
          id?: string
          khoa_id: string
          ngay_hoc?: string | null
          nhan_vien_id: string
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          diem?: number | null
          ghi_chu?: string | null
          id?: string
          khoa_id?: string
          ngay_hoc?: string | null
          nhan_vien_id?: string
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: []
      }
      dao_tao_khoa: {
        Row: {
          bat_buoc: boolean
          chuc_danh: string | null
          hoat_dong: boolean
          id: string
          mo_ta: string | null
          so_gio: number
          tao_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          bat_buoc?: boolean
          chuc_danh?: string | null
          hoat_dong?: boolean
          id?: string
          mo_ta?: string | null
          so_gio?: number
          tao_luc?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          bat_buoc?: boolean
          chuc_danh?: string | null
          hoat_dong?: boolean
          id?: string
          mo_ta?: string | null
          so_gio?: number
          tao_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      kpi_diem: {
        Row: {
          diem: number
          ghi_chu: string | null
          id: string
          nam: number
          nguoi_nhap_id: string | null
          nguon: string
          nhan_vien_id: string
          tao_luc: string
          thang: number
        }
        Insert: {
          diem: number
          ghi_chu?: string | null
          id?: string
          nam: number
          nguoi_nhap_id?: string | null
          nguon?: string
          nhan_vien_id: string
          tao_luc?: string
          thang: number
        }
        Update: {
          diem?: number
          ghi_chu?: string | null
          id?: string
          nam?: number
          nguoi_nhap_id?: string | null
          nguon?: string
          nhan_vien_id?: string
          tao_luc?: string
          thang?: number
        }
        Relationships: []
      }
      kpi_thuong: {
        Row: {
          doi_tuong: string
          hang: number
          id: string
          ky: string
          so_tien: number
        }
        Insert: {
          doi_tuong: string
          hang: number
          id?: string
          ky: string
          so_tien?: number
        }
        Update: {
          doi_tuong?: string
          hang?: number
          id?: string
          ky?: string
          so_tien?: number
        }
        Relationships: []
      }
      phong_van_thoi_viec: {
        Row: {
          co_the_quay_lai: boolean | null
          de_xuat: string | null
          dieu_chua_hai_long: string | null
          dieu_hai_long: string | null
          id: string
          ly_do_chinh: string | null
          ngay_pv: string
          nghi_viec_id: string
          nguoi_pv_id: string | null
          tao_luc: string
        }
        Insert: {
          co_the_quay_lai?: boolean | null
          de_xuat?: string | null
          dieu_chua_hai_long?: string | null
          dieu_hai_long?: string | null
          id?: string
          ly_do_chinh?: string | null
          ngay_pv: string
          nghi_viec_id: string
          nguoi_pv_id?: string | null
          tao_luc?: string
        }
        Update: {
          co_the_quay_lai?: boolean | null
          de_xuat?: string | null
          dieu_chua_hai_long?: string | null
          dieu_hai_long?: string | null
          id?: string
          ly_do_chinh?: string | null
          ngay_pv?: string
          nghi_viec_id?: string
          nguoi_pv_id?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      thang_chuc: {
        Row: {
          cap_bac_id: string | null
          den_chuc_danh: string | null
          den_phong_id: string | null
          hieu_luc_tu: string
          id: string
          loai: string
          ly_do: string | null
          nguoi_tao_id: string | null
          nhan_vien_id: string
          so_quyet_dinh: string | null
          tao_luc: string
          tu_chuc_danh: string | null
          tu_phong_id: string | null
        }
        Insert: {
          cap_bac_id?: string | null
          den_chuc_danh?: string | null
          den_phong_id?: string | null
          hieu_luc_tu: string
          id?: string
          loai: string
          ly_do?: string | null
          nguoi_tao_id?: string | null
          nhan_vien_id: string
          so_quyet_dinh?: string | null
          tao_luc?: string
          tu_chuc_danh?: string | null
          tu_phong_id?: string | null
        }
        Update: {
          cap_bac_id?: string | null
          den_chuc_danh?: string | null
          den_phong_id?: string | null
          hieu_luc_tu?: string
          id?: string
          loai?: string
          ly_do?: string | null
          nguoi_tao_id?: string | null
          nhan_vien_id?: string
          so_quyet_dinh?: string | null
          tao_luc?: string
          tu_chuc_danh?: string | null
          tu_phong_id?: string | null
        }
        Relationships: []
      }
      thu_viec_danh_gia: {
        Row: {
          diem: number
          id: string
          moc: number
          nguoi_danh_gia_id: string | null
          nhan_vien_id: string
          nhan_xet: string | null
          quyet_dinh: string | null
          tao_luc: string
          vai: string
        }
        Insert: {
          diem: number
          id?: string
          moc: number
          nguoi_danh_gia_id?: string | null
          nhan_vien_id: string
          nhan_xet?: string | null
          quyet_dinh?: string | null
          tao_luc?: string
          vai: string
        }
        Update: {
          diem?: number
          id?: string
          moc?: number
          nguoi_danh_gia_id?: string | null
          nhan_vien_id?: string
          nhan_xet?: string | null
          quyet_dinh?: string | null
          tao_luc?: string
          vai?: string
        }
        Relationships: []
      }
      khach_muc_tieu_ngay: {
        Row: {
          chi_nhanh_id: string
          doanh_thu_muc_tieu: number
          ghi_chu: string | null
          goi_ban: string | null
          id: string
          khach_id: string | null
          ngay: string
          nhan_vien_id: string
          sdt: string | null
          tao_boi: string | null
          tao_luc: string
          ten_khach: string
        }
        Insert: {
          chi_nhanh_id: string
          doanh_thu_muc_tieu?: number
          ghi_chu?: string | null
          goi_ban?: string | null
          id?: string
          khach_id?: string | null
          ngay: string
          nhan_vien_id: string
          sdt?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten_khach: string
        }
        Update: {
          chi_nhanh_id?: string
          doanh_thu_muc_tieu?: number
          ghi_chu?: string | null
          goi_ban?: string | null
          id?: string
          khach_id?: string | null
          ngay?: string
          nhan_vien_id?: string
          sdt?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten_khach?: string
        }
        Relationships: []
      }
      muc_tieu_chi_so_nv: {
        Row: {
          chi_nhanh_id: string
          chi_so: string
          ghi_chu: string | null
          gia_tri: number
          id: string
          nam: number
          nhan_vien_id: string
          sua_boi: string | null
          sua_luc: string
          thang: number
        }
        Insert: {
          chi_nhanh_id: string
          chi_so: string
          ghi_chu?: string | null
          gia_tri: number
          id?: string
          nam: number
          nhan_vien_id: string
          sua_boi?: string | null
          sua_luc?: string
          thang: number
        }
        Update: {
          chi_nhanh_id?: string
          chi_so?: string
          ghi_chu?: string | null
          gia_tri?: number
          id?: string
          nam?: number
          nhan_vien_id?: string
          sua_boi?: string | null
          sua_luc?: string
          thang?: number
        }
        Relationships: []
      }
      muc_tieu_nam: {
        Row: {
          chi_nhanh_id: string
          ghi_chu: string | null
          id: string
          muc_tieu: number
          nam: number
          nhan_vien_id: string | null
          sua_boi: string | null
          sua_luc: string
        }
        Insert: {
          chi_nhanh_id: string
          ghi_chu?: string | null
          id?: string
          muc_tieu: number
          nam: number
          nhan_vien_id?: string | null
          sua_boi?: string | null
          sua_luc?: string
        }
        Update: {
          chi_nhanh_id?: string
          ghi_chu?: string | null
          id?: string
          muc_tieu?: number
          nam?: number
          nhan_vien_id?: string | null
          sua_boi?: string | null
          sua_luc?: string
        }
        Relationships: []
      }
      muc_tieu_cong_ty: {
        Row: {
          ghi_chu: string | null
          id: string
          muc_tieu: number
          nam: number
          sua_boi: string | null
          sua_luc: string
          thang: number
        }
        Insert: {
          ghi_chu?: string | null
          id?: string
          muc_tieu: number
          nam: number
          sua_boi?: string | null
          sua_luc?: string
          thang: number
        }
        Update: {
          ghi_chu?: string | null
          id?: string
          muc_tieu?: number
          nam?: number
          sua_boi?: string | null
          sua_luc?: string
          thang?: number
        }
        Relationships: []
      }
      muc_tieu_phong: {
        Row: {
          chi_nhanh_id: string
          ghi_chu: string | null
          id: string
          muc_tieu: number
          nam: number
          phong_ban_id: string
          sua_boi: string | null
          sua_luc: string
          thang: number
        }
        Insert: {
          chi_nhanh_id: string
          ghi_chu?: string | null
          id?: string
          muc_tieu: number
          nam: number
          phong_ban_id: string
          sua_boi?: string | null
          sua_luc?: string
          thang: number
        }
        Update: {
          chi_nhanh_id?: string
          ghi_chu?: string | null
          id?: string
          muc_tieu?: number
          nam?: number
          phong_ban_id?: string
          sua_boi?: string | null
          sua_luc?: string
          thang?: number
        }
        Relationships: []
      }
      muc_tieu_lich_su: {
        Row: {
          cap: string
          chi_nhanh_id: string | null
          cu: number | null
          ghi_chu: string | null
          id: string
          luc: string
          moi: number | null
          nam: number
          nguoi_id: string | null
          nhan_vien_id: string | null
          phong_ban_id: string | null
          thang: number
        }
        Insert: {
          cap: string
          chi_nhanh_id?: string | null
          cu?: number | null
          ghi_chu?: string | null
          id?: string
          luc?: string
          moi?: number | null
          nam: number
          nguoi_id?: string | null
          nhan_vien_id?: string | null
          phong_ban_id?: string | null
          thang: number
        }
        Update: {
          cap?: string
          chi_nhanh_id?: string | null
          cu?: number | null
          ghi_chu?: string | null
          id?: string
          luc?: string
          moi?: number | null
          nam?: number
          nguoi_id?: string | null
          nhan_vien_id?: string | null
          phong_ban_id?: string | null
          thang?: number
        }
        Relationships: []
      }
      kpi_xac_nhan_ngay: {
        Row: {
          luc_xac_nhan: string
          ngay: string
          nhan_vien_id: string
        }
        Insert: {
          luc_xac_nhan?: string
          ngay: string
          nhan_vien_id: string
        }
        Update: {
          luc_xac_nhan?: string
          ngay?: string
          nhan_vien_id?: string
        }
        Relationships: []
      }
      khach_suc_khoe: {
        Row: {
          di_ung: string | null
          khach_id: string
          khai_boi: string | null
          khai_luc: string
          sua_boi: string | null
          sua_luc: string
          thai_ky: string | null
          thuoc_dang_dung: string | null
          tung_dieu_tri: string | null
        }
        Insert: {
          di_ung?: string | null
          khach_id: string
          khai_boi?: string | null
          khai_luc?: string
          sua_boi?: string | null
          sua_luc?: string
          thai_ky?: string | null
          thuoc_dang_dung?: string | null
          tung_dieu_tri?: string | null
        }
        Update: {
          di_ung?: string | null
          khach_id?: string
          khai_boi?: string | null
          khai_luc?: string
          sua_boi?: string | null
          sua_luc?: string
          thai_ky?: string | null
          thuoc_dang_dung?: string | null
          tung_dieu_tri?: string | null
        }
        Relationships: []
      }
      phieu_coc: {
        Row: {
          bao_luu_den: string | null
          chi_nhanh_id: string
          ghi_chu: string | null
          han_tat_toan: string
          hoa_don_id: string | null
          huy_luc: string | null
          id: string
          khach_id: string
          lich_hen_id: string | null
          ly_do_huy: string | null
          ngay_coc: string
          so_tien: number
          tao_boi: string | null
          tao_luc: string
          the_id: string | null
          tu_van_id: string | null
        }
        Insert: {
          bao_luu_den?: string | null
          chi_nhanh_id: string
          ghi_chu?: string | null
          han_tat_toan: string
          hoa_don_id?: string | null
          huy_luc?: string | null
          id?: string
          khach_id: string
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ngay_coc: string
          so_tien: number
          tao_boi?: string | null
          tao_luc?: string
          the_id?: string | null
          tu_van_id?: string | null
        }
        Update: {
          bao_luu_den?: string | null
          chi_nhanh_id?: string
          ghi_chu?: string | null
          han_tat_toan?: string
          hoa_don_id?: string | null
          huy_luc?: string | null
          id?: string
          khach_id?: string
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ngay_coc?: string
          so_tien?: number
          tao_boi?: string | null
          tao_luc?: string
          the_id?: string | null
          tu_van_id?: string | null
        }
        Relationships: []
      }
      the_yeu_cau_dieu_chinh: {
        Row: { id: string; ma: string; the_id: string; chi_nhanh_id: string; loai: string; han_cu: string | null; han_moi: string | null; ly_do: string; trang_thai: string; nguoi_xin_id: string; xin_luc: string; nguoi_duyet_id: string | null; duyet_luc: string | null; ly_do_tu_choi: string | null }
        Insert: { id?: string; ma?: string; the_id: string; chi_nhanh_id: string; loai: string; han_cu?: string | null; han_moi?: string | null; ly_do: string; trang_thai?: string; nguoi_xin_id: string; xin_luc?: string; nguoi_duyet_id?: string | null; duyet_luc?: string | null; ly_do_tu_choi?: string | null }
        Update: { id?: string; ma?: string; the_id?: string; chi_nhanh_id?: string; loai?: string; han_cu?: string | null; han_moi?: string | null; ly_do?: string; trang_thai?: string; nguoi_xin_id?: string; xin_luc?: string; nguoi_duyet_id?: string | null; duyet_luc?: string | null; ly_do_tu_choi?: string | null }
        Relationships: []
      }
      the_bao_luu: {
        Row: { buoi_con_luc_bao_luu: number | null; buoi_tong: number | null; chi_nhanh_id: string; het_han: string; id: string; ket_thuc_ly_do: string | null; ket_thuc_luc: string | null; khach_id: string; ly_do: string; nguoi_id: string | null; tao_luc: string; the_id: string; tu_ngay: string }
        Insert: { buoi_con_luc_bao_luu?: number | null; buoi_tong?: number | null; chi_nhanh_id: string; het_han: string; id?: string; ket_thuc_ly_do?: string | null; ket_thuc_luc?: string | null; khach_id: string; ly_do: string; nguoi_id?: string | null; tao_luc?: string; the_id: string; tu_ngay: string }
        Update: { buoi_con_luc_bao_luu?: number | null; buoi_tong?: number | null; chi_nhanh_id?: string; het_han?: string; id?: string; ket_thuc_ly_do?: string | null; ket_thuc_luc?: string | null; khach_id?: string; ly_do?: string; nguoi_id?: string | null; tao_luc?: string; the_id?: string; tu_ngay?: string }
        Relationships: []
      }
      kpi_xac_nhan_chi_tieu: {
        Row: {
          chi_nhanh_id: string
          ghi_chu: string | null
          luc_xac_nhan: string
          muc_tieu: number
          nam: number
          nhan_vien_id: string
          thang: number
        }
        Insert: {
          chi_nhanh_id: string
          ghi_chu?: string | null
          luc_xac_nhan?: string
          muc_tieu: number
          nam: number
          nhan_vien_id: string
          thang: number
        }
        Update: {
          chi_nhanh_id?: string
          ghi_chu?: string | null
          luc_xac_nhan?: string
          muc_tieu?: number
          nam?: number
          nhan_vien_id?: string
          thang?: number
        }
        Relationships: []
      }
      muc_tieu_khach_moi: {
        Row: {
          chi_nhanh_id: string
          chi_tieu: number
          ghi_chu: string | null
          id: string
          kenh: string
          nam: number
          nhan_vien_id: string | null
          sua_boi: string | null
          sua_luc: string
          thang: number
          thuc_dat: number | null
        }
        Insert: {
          chi_nhanh_id: string
          chi_tieu: number
          ghi_chu?: string | null
          id?: string
          kenh: string
          nam: number
          nhan_vien_id?: string | null
          sua_boi?: string | null
          sua_luc?: string
          thang: number
          thuc_dat?: number | null
        }
        Update: {
          chi_nhanh_id?: string
          chi_tieu?: number
          ghi_chu?: string | null
          id?: string
          kenh?: string
          nam?: number
          nhan_vien_id?: string | null
          sua_boi?: string | null
          sua_luc?: string
          thang?: number
          thuc_dat?: number | null
        }
        Relationships: []
      }
      chuc_mung: {
        Row: {
          luc: string
          nhan_vien_id: string
          thanh_tich_id: string
        }
        Insert: {
          luc?: string
          nhan_vien_id: string
          thanh_tich_id: string
        }
        Update: {
          luc?: string
          nhan_vien_id?: string
          thanh_tich_id?: string
        }
        Relationships: []
      }
      muc_tieu_ngay: {
        Row: {
          chi_nhanh_id: string
          muc_tieu: number
          ngay: string
          nhan_vien_id: string
          sua_boi: string | null
          sua_luc: string
        }
        Insert: {
          chi_nhanh_id: string
          muc_tieu: number
          ngay: string
          nhan_vien_id: string
          sua_boi?: string | null
          sua_luc?: string
        }
        Update: {
          chi_nhanh_id?: string
          muc_tieu?: number
          ngay?: string
          nhan_vien_id?: string
          sua_boi?: string | null
          sua_luc?: string
        }
        Relationships: []
      }
      thanh_tich_ngay: {
        Row: {
          chi_nhanh_id: string | null
          chuoi: number
          dat_luc: string
          id: string
          muc_tieu: number
          ngay: string
          nhan_vien_id: string
          thu_tu: number
          thuc: number
          thuc_cuoi: number
        }
        Insert: {
          chi_nhanh_id?: string | null
          chuoi?: number
          dat_luc?: string
          id?: string
          muc_tieu: number
          ngay: string
          nhan_vien_id: string
          thu_tu: number
          thuc: number
          thuc_cuoi: number
        }
        Update: {
          chi_nhanh_id?: string | null
          chuoi?: number
          dat_luc?: string
          id?: string
          muc_tieu?: number
          ngay?: string
          nhan_vien_id?: string
          thu_tu?: number
          thuc?: number
          thuc_cuoi?: number
        }
        Relationships: []
      }
      muc_tieu_doanh_so: {
        Row: {
          chi_nhanh_id: string
          ghi_chu: string | null
          id: string
          muc_tieu: number
          nam: number
          nhan_vien_id: string | null
          sua_boi: string | null
          so_ngay_lam: number | null
          sua_luc: string
          thang: number
        }
        Insert: {
          chi_nhanh_id: string
          ghi_chu?: string | null
          id?: string
          muc_tieu: number
          nam: number
          nhan_vien_id?: string | null
          sua_boi?: string | null
          so_ngay_lam?: number | null
          sua_luc?: string
          thang: number
        }
        Update: {
          chi_nhanh_id?: string
          ghi_chu?: string | null
          id?: string
          muc_tieu?: number
          nam?: number
          nhan_vien_id?: string | null
          sua_boi?: string | null
          so_ngay_lam?: number | null
          sua_luc?: string
          thang?: number
        }
        Relationships: []
      }
      thu_viec_muc_tieu: {
        Row: {
          id: string
          ket_qua: string
          moc: number
          nguoi_tao_id: string | null
          nhan_vien_id: string
          noi_dung: string
          tao_luc: string
          tieu_chi: string | null
        }
        Insert: {
          id?: string
          ket_qua?: string
          moc: number
          nguoi_tao_id?: string | null
          nhan_vien_id: string
          noi_dung: string
          tao_luc?: string
          tieu_chi?: string | null
        }
        Update: {
          id?: string
          ket_qua?: string
          moc?: number
          nguoi_tao_id?: string | null
          nhan_vien_id?: string
          noi_dung?: string
          tao_luc?: string
          tieu_chi?: string | null
        }
        Relationships: []
      }
      bang_cong_thang: {
        Row: {
          khoa: boolean
          khoa_luc: string | null
          nam: number
          nguoi_khoa_id: string | null
          thang: number
        }
        Insert: {
          khoa?: boolean
          khoa_luc?: string | null
          nam: number
          nguoi_khoa_id?: string | null
          thang: number
        }
        Update: {
          khoa?: boolean
          khoa_luc?: string | null
          nam?: number
          nguoi_khoa_id?: string | null
          thang?: number
        }
        Relationships: [
          {
            foreignKeyName: "bang_cong_thang_nguoi_khoa_id_fkey"
            columns: ["nguoi_khoa_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      bang_luong_dong: {
        Row: {
          an_ca: number
          bhxh_nld: number
          cong_chuan: number
          cong_khac: number
          cong_tinh: number
          dong_phuc: number
          giam_tru: number
          gross: number
          hoa_hong: number
          id: string
          ky_id: string
          luong_co_ban: number
          luong_cong: number
          luong_ot: number
          nha_o: number
          nhan_vien_id: string
          ot_gio: number
          tam_ung: number
          thu_nhap_tinh_thue: number
          thuc_tra: number
          thue_tncn: number
          tinh_trang: string
          tru_khac: number
          tru_vi_pham: number
        }
        Insert: {
          an_ca?: number
          bhxh_nld?: number
          cong_chuan: number
          cong_khac?: number
          cong_tinh: number
          dong_phuc?: number
          giam_tru?: number
          gross: number
          hoa_hong?: number
          id?: string
          ky_id: string
          luong_co_ban: number
          luong_cong: number
          luong_ot?: number
          nha_o?: number
          nhan_vien_id: string
          ot_gio?: number
          tam_ung?: number
          thu_nhap_tinh_thue?: number
          thuc_tra: number
          thue_tncn?: number
          tinh_trang: string
          tru_khac?: number
          tru_vi_pham?: number
        }
        Update: {
          an_ca?: number
          bhxh_nld?: number
          cong_chuan?: number
          cong_khac?: number
          cong_tinh?: number
          dong_phuc?: number
          giam_tru?: number
          gross?: number
          hoa_hong?: number
          id?: string
          ky_id?: string
          luong_co_ban?: number
          luong_cong?: number
          luong_ot?: number
          nha_o?: number
          nhan_vien_id?: string
          ot_gio?: number
          tam_ung?: number
          thu_nhap_tinh_thue?: number
          thuc_tra?: number
          thue_tncn?: number
          tinh_trang?: string
          tru_khac?: number
          tru_vi_pham?: number
        }
        Relationships: [
          {
            foreignKeyName: "bang_luong_dong_ky_id_fkey"
            columns: ["ky_id"]
            isOneToOne: false
            referencedRelation: "ky_luong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bang_luong_dong_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      bang_tin: {
        Row: {
          ghim: boolean
          hien_den: string | null
          hien_tu: string
          hoat_dong: boolean
          id: string
          noi_dung: string
          tao_boi: string | null
          tao_luc: string
          tieu_de: string
        }
        Insert: {
          ghim?: boolean
          hien_den?: string | null
          hien_tu?: string
          hoat_dong?: boolean
          id?: string
          noi_dung: string
          tao_boi?: string | null
          tao_luc?: string
          tieu_de: string
        }
        Update: {
          ghim?: boolean
          hien_den?: string | null
          hien_tu?: string
          hoat_dong?: boolean
          id?: string
          noi_dung?: string
          tao_boi?: string | null
          tao_luc?: string
          tieu_de?: string
        }
        Relationships: [
          {
            foreignKeyName: "bang_tin_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_bai_viet: {
        Row: {
          anh: string | null
          cap_nhat_luc: string
          chuyen_muc_id: string
          hoat_dong: boolean
          id: string
          mo_ta_ngan: string | null
          noi_dung: string
          tao_boi: string | null
          tao_luc: string
          tieu_bieu: boolean
          tieu_de: string
        }
        Insert: {
          anh?: string | null
          cap_nhat_luc?: string
          chuyen_muc_id: string
          hoat_dong?: boolean
          id?: string
          mo_ta_ngan?: string | null
          noi_dung: string
          tao_boi?: string | null
          tao_luc?: string
          tieu_bieu?: boolean
          tieu_de: string
        }
        Update: {
          anh?: string | null
          cap_nhat_luc?: string
          chuyen_muc_id?: string
          hoat_dong?: boolean
          id?: string
          mo_ta_ngan?: string | null
          noi_dung?: string
          tao_boi?: string | null
          tao_luc?: string
          tieu_bieu?: boolean
          tieu_de?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_bai_viet_chuyen_muc_id_fkey"
            columns: ["chuyen_muc_id"]
            isOneToOne: false
            referencedRelation: "blog_chuyen_muc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_bai_viet_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_chuyen_muc: {
        Row: {
          cap_nhat_luc: string
          hoat_dong: boolean
          id: string
          mo_ta: string | null
          tao_luc: string
          thu_tu: number
          tieu_de: string
        }
        Insert: {
          cap_nhat_luc?: string
          hoat_dong?: boolean
          id?: string
          mo_ta?: string | null
          tao_luc?: string
          thu_tu?: number
          tieu_de: string
        }
        Update: {
          cap_nhat_luc?: string
          hoat_dong?: boolean
          id?: string
          mo_ta?: string | null
          tao_luc?: string
          thu_tu?: number
          tieu_de?: string
        }
        Relationships: []
      }
      bao_cao_ngay: {
        Row: {
          cap_nhat_luc: string
          da_lam: string
          id: string
          ke_hoach: string | null
          ngay: string
          nguoi_nop_id: string
          nhan_vien_id: string
          vuong: string | null
        }
        Insert: {
          cap_nhat_luc?: string
          da_lam: string
          id?: string
          ke_hoach?: string | null
          ngay: string
          nguoi_nop_id: string
          nhan_vien_id: string
          vuong?: string | null
        }
        Update: {
          cap_nhat_luc?: string
          da_lam?: string
          id?: string
          ke_hoach?: string | null
          ngay?: string
          nguoi_nop_id?: string
          nhan_vien_id?: string
          vuong?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bao_cao_ngay_nguoi_nop_id_fkey"
            columns: ["nguoi_nop_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_cao_ngay_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      bao_cao_sang: {
        Row: {
          chi_nhanh_id: string | null
          du_lieu: Json
          id: string
          ngay: string
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          du_lieu: Json
          id?: string
          ngay: string
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string | null
          du_lieu?: Json
          id?: string
          ngay?: string
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "bao_cao_sang_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      bao_gia_don_mua: {
        Row: {
          don_mua_id: string
          duoc_chon: boolean
          ghi_chu: string | null
          id: string
          link_file: string | null
          ncc_id: string
          nguoi_id: string
          tao_luc: string
          tong_tien: number
        }
        Insert: {
          don_mua_id: string
          duoc_chon?: boolean
          ghi_chu?: string | null
          id?: string
          link_file?: string | null
          ncc_id: string
          nguoi_id: string
          tao_luc?: string
          tong_tien: number
        }
        Update: {
          don_mua_id?: string
          duoc_chon?: boolean
          ghi_chu?: string | null
          id?: string
          link_file?: string | null
          ncc_id?: string
          nguoi_id?: string
          tao_luc?: string
          tong_tien?: number
        }
        Relationships: [
          {
            foreignKeyName: "bao_gia_don_mua_don_mua_id_fkey"
            columns: ["don_mua_id"]
            isOneToOne: false
            referencedRelation: "don_mua"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_gia_don_mua_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "nha_cung_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_gia_don_mua_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "v_cong_no_ncc"
            referencedColumns: ["ncc_id"]
          },
          {
            foreignKeyName: "bao_gia_don_mua_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      bao_hanh_lan: {
        Row: {
          bien_chung_id: string | null
          buoi_cuoi_id: string | null
          dich_vu_id: string
          ghi_chu: string | null
          id: string
          khach_id: string
          khieu_nai_id: string | null
          moc: string
          ngay_dich_vu_cuoi: string
          ngay_lam_lai: string
          nguoi_ghi_id: string
          tao_luc: string
          ty_le_giam: number | null
        }
        Insert: {
          bien_chung_id?: string | null
          buoi_cuoi_id?: string | null
          dich_vu_id: string
          ghi_chu?: string | null
          id?: string
          khach_id: string
          khieu_nai_id?: string | null
          moc: string
          ngay_dich_vu_cuoi: string
          ngay_lam_lai?: string
          nguoi_ghi_id: string
          tao_luc?: string
          ty_le_giam?: number | null
        }
        Update: {
          bien_chung_id?: string | null
          buoi_cuoi_id?: string | null
          dich_vu_id?: string
          ghi_chu?: string | null
          id?: string
          khach_id?: string
          khieu_nai_id?: string | null
          moc?: string
          ngay_dich_vu_cuoi?: string
          ngay_lam_lai?: string
          nguoi_ghi_id?: string
          tao_luc?: string
          ty_le_giam?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bao_hanh_lan_bien_chung_id_fkey"
            columns: ["bien_chung_id"]
            isOneToOne: false
            referencedRelation: "bien_chung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_hanh_lan_buoi_cuoi_id_fkey"
            columns: ["buoi_cuoi_id"]
            isOneToOne: false
            referencedRelation: "buoi_thuc_hien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_hanh_lan_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_hanh_lan_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_hanh_lan_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_hanh_lan_khieu_nai_id_fkey"
            columns: ["khieu_nai_id"]
            isOneToOne: false
            referencedRelation: "khieu_nai"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bao_hanh_lan_nguoi_ghi_id_fkey"
            columns: ["nguoi_ghi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      bien_chung: {
        Row: {
          bac_si_id: string | null
          bao_lanh_dao_luc: string
          bao_luc: string
          buoi_id: string | null
          cam_ket: string | null
          chan_doan: string | null
          chi_nhanh_id: string | null
          dau_hieu: string
          dich_vu_id: string | null
          dong_luc: string | null
          id: string
          khach_id: string
          khieu_nai_id: string | null
          ma: string
          nguoi_bao_id: string
          nguyen_nhan_goc: string | null
          phong_ngua: string | null
          phuong_an: string | null
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          bac_si_id?: string | null
          bao_lanh_dao_luc?: string
          bao_luc?: string
          buoi_id?: string | null
          cam_ket?: string | null
          chan_doan?: string | null
          chi_nhanh_id?: string | null
          dau_hieu: string
          dich_vu_id?: string | null
          dong_luc?: string | null
          id?: string
          khach_id: string
          khieu_nai_id?: string | null
          ma: string
          nguoi_bao_id: string
          nguyen_nhan_goc?: string | null
          phong_ngua?: string | null
          phuong_an?: string | null
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          bac_si_id?: string | null
          bao_lanh_dao_luc?: string
          bao_luc?: string
          buoi_id?: string | null
          cam_ket?: string | null
          chan_doan?: string | null
          chi_nhanh_id?: string | null
          dau_hieu?: string
          dich_vu_id?: string | null
          dong_luc?: string | null
          id?: string
          khach_id?: string
          khieu_nai_id?: string | null
          ma?: string
          nguoi_bao_id?: string
          nguyen_nhan_goc?: string | null
          phong_ngua?: string | null
          phuong_an?: string | null
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "bien_chung_bac_si_id_fkey"
            columns: ["bac_si_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_buoi_id_fkey"
            columns: ["buoi_id"]
            isOneToOne: false
            referencedRelation: "buoi_thuc_hien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_khieu_nai_id_fkey"
            columns: ["khieu_nai_id"]
            isOneToOne: false
            referencedRelation: "khieu_nai"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bien_chung_nguoi_bao_id_fkey"
            columns: ["nguoi_bao_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      buoi_cho_lam: {
        Row: {
          buoc_tong: number | null
          buoc_xong: number | null
          vat_tu_luc: string | null
          vat_tu_sua: Json | null
          bac_si_id: string | null
          bat_dau_boi: string | null
          bat_dau_luc: string | null
          bo_qua_cam_ket_boi: string | null
          bo_qua_cam_ket_ly_do: string | null
          buoi_id: string | null
          buoi_ids: string[]
          hoa_don_dong_id: string | null
          hoa_don_id: string | null
          so_luong: number
          cap_nhat_luc: string
          chi_nhanh_id: string
          chuyen_boi: string | null
          chuyen_luc: string
          dich_vu_id: string
          ghi_chu: string | null
          id: string
          ke_tiep_ngay: string | null
          ke_tiep_noi_dung: string | null
          khach_id: string
          lich_hen_id: string | null
          ly_do: string | null
          ngay: string
          nv_ids: string[]
          tham_so: Json
          the_id: string | null
          trang_thai: string
          tu_van_de_xuat: string | null
          tu_van_ids: string[]
          tu_van_tinh_trang: string | null
          xong_luc: string | null
          xu_ly_boi: string | null
        }
        Insert: {
          buoc_tong?: number | null
          buoc_xong?: number | null
          vat_tu_luc?: string | null
          vat_tu_sua?: Json | null
          bac_si_id?: string | null
          bat_dau_boi?: string | null
          bat_dau_luc?: string | null
          bo_qua_cam_ket_boi?: string | null
          bo_qua_cam_ket_ly_do?: string | null
          buoi_id?: string | null
          buoi_ids?: string[]
          hoa_don_dong_id?: string | null
          hoa_don_id?: string | null
          so_luong?: number
          cap_nhat_luc?: string
          chi_nhanh_id: string
          chuyen_boi?: string | null
          chuyen_luc?: string
          dich_vu_id: string
          ghi_chu?: string | null
          id?: string
          ke_tiep_ngay?: string | null
          ke_tiep_noi_dung?: string | null
          khach_id: string
          lich_hen_id?: string | null
          ly_do?: string | null
          ngay?: string
          nv_ids: string[]
          tham_so?: Json
          the_id?: string | null
          trang_thai?: string
          tu_van_de_xuat?: string | null
          tu_van_ids?: string[]
          tu_van_tinh_trang?: string | null
          xong_luc?: string | null
          xu_ly_boi?: string | null
        }
        Update: {
          buoc_tong?: number | null
          buoc_xong?: number | null
          vat_tu_luc?: string | null
          vat_tu_sua?: Json | null
          bac_si_id?: string | null
          bat_dau_boi?: string | null
          bat_dau_luc?: string | null
          bo_qua_cam_ket_boi?: string | null
          bo_qua_cam_ket_ly_do?: string | null
          buoi_id?: string | null
          buoi_ids?: string[]
          hoa_don_dong_id?: string | null
          hoa_don_id?: string | null
          so_luong?: number
          cap_nhat_luc?: string
          chi_nhanh_id?: string
          chuyen_boi?: string | null
          chuyen_luc?: string
          dich_vu_id?: string
          ghi_chu?: string | null
          id?: string
          ke_tiep_ngay?: string | null
          ke_tiep_noi_dung?: string | null
          khach_id?: string
          lich_hen_id?: string | null
          ly_do?: string | null
          ngay?: string
          nv_ids?: string[]
          tham_so?: Json
          the_id?: string | null
          trang_thai?: string
          tu_van_de_xuat?: string | null
          tu_van_ids?: string[]
          tu_van_tinh_trang?: string | null
          xong_luc?: string | null
          xu_ly_boi?: string | null
        }
        Relationships: []
      }
      buoc_quy_trinh: {
        Row: {
          dung_chung: boolean
          goi_y_vat_tu: string | null
          hoat_dong: boolean
          id: string
          khoa: string
          tao_luc: string
          ten: string
        }
        Insert: {
          dung_chung?: boolean
          goi_y_vat_tu?: string | null
          hoat_dong?: boolean
          id?: string
          khoa: string
          tao_luc?: string
          ten: string
        }
        Update: {
          dung_chung?: boolean
          goi_y_vat_tu?: string | null
          hoat_dong?: boolean
          id?: string
          khoa?: string
          tao_luc?: string
          ten?: string
        }
        Relationships: []
      }
      dich_vu_buoc: {
        Row: {
          buoc_id: string
          dich_vu_id: string
          goi_y_vat_tu: string | null
          nguon: string | null
          thu_tu: number
        }
        Insert: {
          buoc_id: string
          dich_vu_id: string
          goi_y_vat_tu?: string | null
          nguon?: string | null
          thu_tu: number
        }
        Update: {
          buoc_id?: string
          dich_vu_id?: string
          goi_y_vat_tu?: string | null
          nguon?: string | null
          thu_tu?: number
        }
        Relationships: []
      }
      luot_buoc: {
        Row: {
          buoc_id: string
          chi_nhanh_id: string
          ghi_chu: string | null
          id: string
          khach_id: string
          luot_ids: string[]
          ngay: string
          xong_boi: string | null
          xong_luc: string
        }
        Insert: {
          buoc_id: string
          chi_nhanh_id: string
          ghi_chu?: string | null
          id?: string
          khach_id: string
          luot_ids?: string[]
          ngay?: string
          xong_boi?: string | null
          xong_luc?: string
        }
        Update: {
          buoc_id?: string
          chi_nhanh_id?: string
          ghi_chu?: string | null
          id?: string
          khach_id?: string
          luot_ids?: string[]
          ngay?: string
          xong_boi?: string | null
          xong_luc?: string
        }
        Relationships: []
      }
      buoi_nhan_vien: {
        Row: {
          buoi_id: string
          nhan_vien_id: string
          tao_luc: string
          thu_tu: number
          ti_le: number
          vai: string
        }
        Insert: {
          buoi_id: string
          nhan_vien_id: string
          tao_luc?: string
          thu_tu?: number
          ti_le: number
          vai: string
        }
        Update: {
          buoi_id?: string
          nhan_vien_id?: string
          tao_luc?: string
          thu_tu?: number
          ti_le?: number
          vai?: string
        }
        Relationships: []
      }
      buoi_thuc_hien: {
        Row: {
          bac_si_id: string | null
          chi_nhanh_id: string
          dich_vu_id: string
          doanh_thu_buoi: number
          ghi_chu: string | null
          huy_luc: string | null
          id: string
          khach_id: string
          lich_hen_id: string | null
          ly_do_huy: string | null
          ngay_lam: string
          nv_thuc_hien_id: string
          tao_boi: string | null
          tao_luc: string
          tham_so: Json
          the_id: string | null
          trang_thai: string
        }
        Insert: {
          bac_si_id?: string | null
          chi_nhanh_id: string
          dich_vu_id: string
          doanh_thu_buoi?: number
          ghi_chu?: string | null
          huy_luc?: string | null
          id?: string
          khach_id: string
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ngay_lam?: string
          nv_thuc_hien_id: string
          tao_boi?: string | null
          tao_luc?: string
          tham_so?: Json
          the_id?: string | null
          trang_thai?: string
        }
        Update: {
          bac_si_id?: string | null
          chi_nhanh_id?: string
          dich_vu_id?: string
          doanh_thu_buoi?: number
          ghi_chu?: string | null
          huy_luc?: string | null
          id?: string
          khach_id?: string
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ngay_lam?: string
          nv_thuc_hien_id?: string
          tao_boi?: string | null
          tao_luc?: string
          tham_so?: Json
          the_id?: string | null
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "buoi_thuc_hien_bac_si_id_fkey"
            columns: ["bac_si_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_lich_hen_id_fkey"
            columns: ["lich_hen_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_nv_thuc_hien_id_fkey"
            columns: ["nv_thuc_hien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "the_khach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buoi_thuc_hien_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "v_the_khach"
            referencedColumns: ["id"]
          },
        ]
      }
      ca_lam: {
        Row: {
          dung_sai_phut: number
          gio_chuan: number
          gio_ra: string
          gio_vao: string
          hoat_dong: boolean
          id: string
          ma: string
          nghi_phut: number
          ten: string
        }
        Insert: {
          dung_sai_phut?: number
          gio_chuan?: number
          gio_ra: string
          gio_vao: string
          hoat_dong?: boolean
          id?: string
          ma: string
          nghi_phut?: number
          ten: string
        }
        Update: {
          dung_sai_phut?: number
          gio_chuan?: number
          gio_ra?: string
          gio_vao?: string
          hoat_dong?: boolean
          id?: string
          ma?: string
          nghi_phut?: number
          ten?: string
        }
        Relationships: []
      }
      ca_thu_ngan: {
        Row: {
          chenh_lech: number | null
          chi_nhanh_id: string
          dong_luc: string | null
          ghi_chu: string | null
          ghi_chu_mo: string | null
          ht_chuyen_khoan: number | null
          ht_hoan_khac: number | null
          ht_hoan_tien_mat: number | null
          ht_quet_the: number | null
          ht_ship_cod: number | null
          ht_so_giao_dich: number | null
          ht_tien_mat: number | null
          ht_vi_dien_tu: number | null
          id: string
          mo_luc: string
          nguoi_chot_ho_id: string | null
          nguoi_nhan_ca_id: string | null
          thu_ngan_id: string
          tien_dau_ca: number
          tien_mat_dem: number | null
          tien_mat_ly_thuyet: number | null
          trang_thai: string
        }
        Insert: {
          chenh_lech?: number | null
          chi_nhanh_id: string
          dong_luc?: string | null
          ghi_chu?: string | null
          ghi_chu_mo?: string | null
          ht_chuyen_khoan?: number | null
          ht_hoan_khac?: number | null
          ht_hoan_tien_mat?: number | null
          ht_quet_the?: number | null
          ht_ship_cod?: number | null
          ht_so_giao_dich?: number | null
          ht_tien_mat?: number | null
          ht_vi_dien_tu?: number | null
          id?: string
          mo_luc?: string
          nguoi_chot_ho_id?: string | null
          nguoi_nhan_ca_id?: string | null
          thu_ngan_id: string
          tien_dau_ca: number
          tien_mat_dem?: number | null
          tien_mat_ly_thuyet?: number | null
          trang_thai?: string
        }
        Update: {
          chenh_lech?: number | null
          chi_nhanh_id?: string
          dong_luc?: string | null
          ghi_chu?: string | null
          ghi_chu_mo?: string | null
          ht_chuyen_khoan?: number | null
          ht_hoan_khac?: number | null
          ht_hoan_tien_mat?: number | null
          ht_quet_the?: number | null
          ht_ship_cod?: number | null
          ht_so_giao_dich?: number | null
          ht_tien_mat?: number | null
          ht_vi_dien_tu?: number | null
          id?: string
          mo_luc?: string
          nguoi_chot_ho_id?: string | null
          nguoi_nhan_ca_id?: string | null
          thu_ngan_id?: string
          tien_dau_ca?: number
          tien_mat_dem?: number | null
          tien_mat_ly_thuyet?: number | null
          trang_thai?: string
        }
        Relationships: []
      }
      canh_bao: {
        Row: {
          bao_lan_cuoi: string | null
          chi_nhanh_id: string | null
          doi_tuong_bang: string | null
          doi_tuong_id: string | null
          id: number
          khoa_trung: string
          lan_bao: number
          loai: string
          ly_do_xu_ly: string | null
          mang: string
          muc_do: string
          noi_dung: string
          phat_hien_luc: string
          so_lieu: Json | null
          trang_thai: string
          xu_ly_boi: string | null
          xu_ly_luc: string | null
        }
        Insert: {
          bao_lan_cuoi?: string | null
          chi_nhanh_id?: string | null
          doi_tuong_bang?: string | null
          doi_tuong_id?: string | null
          id?: number
          khoa_trung: string
          lan_bao?: number
          loai: string
          ly_do_xu_ly?: string | null
          mang: string
          muc_do: string
          noi_dung: string
          phat_hien_luc?: string
          so_lieu?: Json | null
          trang_thai?: string
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
        }
        Update: {
          bao_lan_cuoi?: string | null
          chi_nhanh_id?: string | null
          doi_tuong_bang?: string | null
          doi_tuong_id?: string | null
          id?: number
          khoa_trung?: string
          lan_bao?: number
          loai?: string
          ly_do_xu_ly?: string | null
          mang?: string
          muc_do?: string
          noi_dung?: string
          phat_hien_luc?: string
          so_lieu?: Json | null
          trang_thai?: string
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
        }
        Relationships: []
      }
      cau_hinh: {
        Row: {
          ghi_chu: string | null
          gia_tri: string
          khoa: string
        }
        Insert: {
          ghi_chu?: string | null
          gia_tri: string
          khoa: string
        }
        Update: {
          ghi_chu?: string | null
          gia_tri?: string
          khoa?: string
        }
        Relationships: []
      }
      cham_cong: {
        Row: {
          ca_id: string | null
          cap_nhat_luc: string
          cong: number
          ghi_chu: string | null
          id: string
          loi: string | null
          ngay: string
          nguoi_id: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          phuong_thuc: string
          ra: string | null
          tao_luc: string
          tre_phut: number
          vao: string | null
          ve_som_phut: number
        }
        Insert: {
          ca_id?: string | null
          cap_nhat_luc?: string
          cong?: number
          ghi_chu?: string | null
          id?: string
          loi?: string | null
          ngay: string
          nguoi_id?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          phuong_thuc?: string
          ra?: string | null
          tao_luc?: string
          tre_phut?: number
          vao?: string | null
          ve_som_phut?: number
        }
        Update: {
          ca_id?: string | null
          cap_nhat_luc?: string
          cong?: number
          ghi_chu?: string | null
          id?: string
          loi?: string | null
          ngay?: string
          nguoi_id?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          phuong_thuc?: string
          ra?: string | null
          tao_luc?: string
          tre_phut?: number
          vao?: string | null
          ve_som_phut?: number
        }
        Relationships: [
          {
            foreignKeyName: "cham_cong_ca_id_fkey"
            columns: ["ca_id"]
            isOneToOne: false
            referencedRelation: "ca_lam"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cham_cong_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cham_cong_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cham_cong_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      cham_soc_cuoc_goi: {
        Row: {
          chi_nhanh_id: string | null
          chi_tiet: string | null
          id: string
          khach_id: string
          khong_can_goi_lai: boolean
          loai: string
          ngay_goc: string
          ngay_goi_lai: string | null
          nguoi_id: string | null
          noi_dung: string | null
          tao_luc: string
          trang_thai: string
          diem: number | null
          y_kien: string | null
        }
        Insert: {
          chi_nhanh_id?: string | null
          chi_tiet?: string | null
          id?: string
          khach_id: string
          khong_can_goi_lai?: boolean
          loai: string
          ngay_goc: string
          ngay_goi_lai?: string | null
          nguoi_id?: string | null
          noi_dung?: string | null
          tao_luc?: string
          trang_thai: string
          diem?: number | null
          y_kien?: string | null
        }
        Update: {
          chi_nhanh_id?: string | null
          chi_tiet?: string | null
          id?: string
          khach_id?: string
          khong_can_goi_lai?: boolean
          loai?: string
          ngay_goc?: string
          ngay_goi_lai?: string | null
          nguoi_id?: string | null
          noi_dung?: string | null
          tao_luc?: string
          trang_thai?: string
          diem?: number | null
          y_kien?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cham_soc_cuoc_goi_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cham_soc_cuoc_goi_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cham_soc_cuoc_goi_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cham_soc_cuoc_goi_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_cuoc: {
        Row: {
          id: string
          nhan_vien_id: string
          tao_luc: string
        }
        Insert: {
          id?: string
          nhan_vien_id: string
          tao_luc?: string
        }
        Update: {
          id?: string
          nhan_vien_id?: string
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_cuoc_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: true
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_nhip: {
        Row: {
          id: number
          luc: string
        }
        Insert: {
          id: number
          luc?: string
        }
        Update: {
          id?: number
          luc?: string
        }
        Relationships: []
      }
      chat_tin: {
        Row: {
          cuoc_id: string
          da_duyet_luc: string | null
          han_thong_hanh: string | null
          hoi_tin_id: string | null
          id: string
          loai: string
          nhan_vien_id: string
          nhanh_sua: string | null
          noi_dung: string
          tao_luc: string
          tep_duong_dan: string | null
          tep_ten: string | null
          thong_hanh: string | null
          trang_thai: string
          vai: string
          vai_tro_chup: string | null
          xong_luc: string | null
        }
        Insert: {
          cuoc_id: string
          da_duyet_luc?: string | null
          han_thong_hanh?: string | null
          hoi_tin_id?: string | null
          id?: string
          loai?: string
          nhan_vien_id: string
          nhanh_sua?: string | null
          noi_dung: string
          tao_luc?: string
          tep_duong_dan?: string | null
          tep_ten?: string | null
          thong_hanh?: string | null
          trang_thai?: string
          vai: string
          vai_tro_chup?: string | null
          xong_luc?: string | null
        }
        Update: {
          cuoc_id?: string
          da_duyet_luc?: string | null
          han_thong_hanh?: string | null
          hoi_tin_id?: string | null
          id?: string
          loai?: string
          nhan_vien_id?: string
          nhanh_sua?: string | null
          noi_dung?: string
          tao_luc?: string
          tep_duong_dan?: string | null
          tep_ten?: string | null
          thong_hanh?: string | null
          trang_thai?: string
          vai?: string
          vai_tro_chup?: string | null
          xong_luc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_tin_cuoc_id_fkey"
            columns: ["cuoc_id"]
            isOneToOne: false
            referencedRelation: "chat_cuoc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_tin_hoi_tin_id_fkey"
            columns: ["hoi_tin_id"]
            isOneToOne: false
            referencedRelation: "chat_tin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_tin_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      chi_nhanh: {
        Row: {
          dia_chi: string | null
          dien_thoai: string | null
          gio_lam_viec: Json | null
          hien_dat_lich: boolean
          hoat_dong: boolean
          id: string
          ma: string
          mo_ta: string | null
          phu_trach_lead_id: string | null
          phuong_quan: string | null
          quoc_gia: string
          tao_luc: string
          ten: string
          thanh_pho: string | null
          thu_tu: number
        }
        Insert: {
          dia_chi?: string | null
          dien_thoai?: string | null
          gio_lam_viec?: Json | null
          hien_dat_lich?: boolean
          hoat_dong?: boolean
          id?: string
          ma: string
          mo_ta?: string | null
          phu_trach_lead_id?: string | null
          phuong_quan?: string | null
          quoc_gia?: string
          tao_luc?: string
          ten: string
          thanh_pho?: string | null
          thu_tu?: number
        }
        Update: {
          dia_chi?: string | null
          dien_thoai?: string | null
          gio_lam_viec?: Json | null
          hien_dat_lich?: boolean
          hoat_dong?: boolean
          id?: string
          ma?: string
          mo_ta?: string | null
          phu_trach_lead_id?: string | null
          phuong_quan?: string | null
          quoc_gia?: string
          tao_luc?: string
          ten?: string
          thanh_pho?: string | null
          thu_tu?: number
        }
        Relationships: []
      }
      cs_hoa_hong: {
        Row: {
          cau_hinh: Json
          hieu_luc_tu: string
          id: string
          sua_boi: string | null
          sua_luc: string
          ten: string
        }
        Insert: {
          cau_hinh: Json
          hieu_luc_tu: string
          id?: string
          sua_boi?: string | null
          sua_luc?: string
          ten: string
        }
        Update: {
          cau_hinh?: Json
          hieu_luc_tu?: string
          id?: string
          sua_boi?: string | null
          sua_luc?: string
          ten?: string
        }
        Relationships: []
      }
      cs_hh_danh_muc: {
        Row: {
          dich_vu_id: string | null
          gia_khuyen_mai: number
          goi_id: string | null
          id: string
          ten: string
          thu_tu: number
        }
        Insert: {
          dich_vu_id?: string | null
          gia_khuyen_mai: number
          goi_id?: string | null
          id?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          dich_vu_id?: string | null
          gia_khuyen_mai?: number
          goi_id?: string | null
          id?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      cs_hh_thang_cn: {
        Row: {
          chi_nhanh_id: string
          chi_phi_qc: number | null
          doanh_so_chot: number | null
          doanh_so_dv_chot: number | null
          ghi_chu: string | null
          nam: number
          sua_boi: string | null
          sua_luc: string
          thang: number
        }
        Insert: {
          chi_nhanh_id: string
          chi_phi_qc?: number | null
          doanh_so_chot?: number | null
          doanh_so_dv_chot?: number | null
          ghi_chu?: string | null
          nam: number
          sua_boi?: string | null
          sua_luc?: string
          thang: number
        }
        Update: {
          chi_nhanh_id?: string
          chi_phi_qc?: number | null
          doanh_so_chot?: number | null
          doanh_so_dv_chot?: number | null
          ghi_chu?: string | null
          nam?: number
          sua_boi?: string | null
          sua_luc?: string
          thang?: number
        }
        Relationships: []
      }
      cs_hh_thang_nv: {
        Row: {
          chi_tieu: number | null
          dat_dieu_kien: boolean
          ghi_chu: string | null
          nam: number
          nhan_vien_id: string
          sua_boi: string | null
          sua_luc: string
          thang: number
        }
        Insert: {
          chi_tieu?: number | null
          dat_dieu_kien?: boolean
          ghi_chu?: string | null
          nam: number
          nhan_vien_id: string
          sua_boi?: string | null
          sua_luc?: string
          thang: number
        }
        Update: {
          chi_tieu?: number | null
          dat_dieu_kien?: boolean
          ghi_chu?: string | null
          nam?: number
          nhan_vien_id?: string
          sua_boi?: string | null
          sua_luc?: string
          thang?: number
        }
        Relationships: []
      }
      cs_hh_chot: {
        Row: {
          chi_tiet: Json | null
          chot_luc: string
          khoan: string
          nam: number
          nguoi_id: string | null
          nhan_vien_id: string
          so_tien: number
          thang: number
        }
        Insert: {
          chi_tiet?: Json | null
          chot_luc?: string
          khoan: string
          nam: number
          nguoi_id?: string | null
          nhan_vien_id: string
          so_tien: number
          thang: number
        }
        Update: {
          chi_tiet?: Json | null
          chot_luc?: string
          khoan?: string
          nam?: number
          nguoi_id?: string | null
          nhan_vien_id?: string
          so_tien?: number
          thang?: number
        }
        Relationships: []
      }
      phi_tl_don_gia: {
        Row: {
          dich_vu_ids: string[]
          doi_tuong: string
          don_gia: number | null
          dvt: string
          id: string
          kieu: string
          nhom: string
          nhom_dich_vu_ids: string[]
          stt: number
          tao_boi: string | null
          tao_luc: string | null
          ten: string
          ten_ghep: string[]
          ti_le: number | null
        }
        Insert: {
          dich_vu_ids?: string[]
          doi_tuong: string
          don_gia?: number | null
          dvt: string
          id?: string
          kieu?: string
          nhom: string
          nhom_dich_vu_ids?: string[]
          stt: number
          tao_boi?: string | null
          tao_luc?: string | null
          ten: string
          ten_ghep?: string[]
          ti_le?: number | null
        }
        Update: {
          dich_vu_ids?: string[]
          doi_tuong?: string
          don_gia?: number | null
          dvt?: string
          id?: string
          kieu?: string
          nhom?: string
          nhom_dich_vu_ids?: string[]
          stt?: number
          tao_boi?: string | null
          tao_luc?: string | null
          ten?: string
          ten_ghep?: string[]
          ti_le?: number | null
        }
        Relationships: []
      }
      cs_hh_gia_goi: {
        Row: {
          dong_id: string
          ghi_chu: string | null
          gia_ca_goi: number
          nguoi_id: string | null
          so_buoi: number | null
          sua_luc: string
        }
        Insert: {
          dong_id: string
          ghi_chu?: string | null
          gia_ca_goi: number
          nguoi_id?: string | null
          so_buoi?: number | null
          sua_luc?: string
        }
        Update: {
          dong_id?: string
          ghi_chu?: string | null
          gia_ca_goi?: number
          nguoi_id?: string | null
          so_buoi?: number | null
          sua_luc?: string
        }
        Relationships: []
      }
      phi_tl_loai_tru: {
        Row: {
          dong_id: string
          ly_do: string
          nguoi_id: string | null
          tao_luc: string
        }
        Insert: {
          dong_id: string
          ly_do: string
          nguoi_id?: string | null
          tao_luc?: string
        }
        Update: {
          dong_id?: string
          ly_do?: string
          nguoi_id?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      chi_phi_qc_ngay: {
        Row: {
          chi_phi: number
          chien_dich_id: string
          click: number
          hien_thi: number
          id: string
          lead_so: number
          ngay: string
          nguoi_id: string | null
          tao_luc: string
          tiep_can: number
          tin_nhan_moi: number
        }
        Insert: {
          chi_phi?: number
          chien_dich_id: string
          click?: number
          hien_thi?: number
          id?: string
          lead_so?: number
          ngay: string
          nguoi_id?: string | null
          tao_luc?: string
          tiep_can?: number
          tin_nhan_moi?: number
        }
        Update: {
          chi_phi?: number
          chien_dich_id?: string
          click?: number
          hien_thi?: number
          id?: string
          lead_so?: number
          ngay?: string
          nguoi_id?: string | null
          tao_luc?: string
          tiep_can?: number
          tin_nhan_moi?: number
        }
        Relationships: [
          {
            foreignKeyName: "chi_phi_qc_ngay_chien_dich_id_fkey"
            columns: ["chien_dich_id"]
            isOneToOne: false
            referencedRelation: "chien_dich"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chi_phi_qc_ngay_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      chien_dich: {
        Row: {
          doi_tuong: string | null
          insight: string | null
          key_visual: string | null
          kpi_don_vi: string | null
          kpi_mo_ta: string | null
          kpi_muc_tieu: number | null
          thong_diep: string | null
          bat_dau: string | null
          chi_nhanh_id: string | null
          ghi_chu: string | null
          id: string
          kenh: string | null
          ket_thuc: string | null
          ma: string
          muc_tieu: string
          ngan_sach: number
          nguoi_duyet_id: string | null
          nguon_id: string | null
          owner_id: string | null
          tao_luc: string
          ten: string
          trang_thai: string
        }
        Insert: {
          doi_tuong?: string | null
          insight?: string | null
          key_visual?: string | null
          kpi_don_vi?: string | null
          kpi_mo_ta?: string | null
          kpi_muc_tieu?: number | null
          thong_diep?: string | null
          bat_dau?: string | null
          chi_nhanh_id?: string | null
          ghi_chu?: string | null
          id?: string
          kenh?: string | null
          ket_thuc?: string | null
          ma: string
          muc_tieu: string
          ngan_sach?: number
          nguoi_duyet_id?: string | null
          nguon_id?: string | null
          owner_id?: string | null
          tao_luc?: string
          ten: string
          trang_thai?: string
        }
        Update: {
          doi_tuong?: string | null
          insight?: string | null
          key_visual?: string | null
          kpi_don_vi?: string | null
          kpi_mo_ta?: string | null
          kpi_muc_tieu?: number | null
          thong_diep?: string | null
          bat_dau?: string | null
          chi_nhanh_id?: string | null
          ghi_chu?: string | null
          id?: string
          kenh?: string | null
          ket_thuc?: string | null
          ma?: string
          muc_tieu?: string
          ngan_sach?: number
          nguoi_duyet_id?: string | null
          nguon_id?: string | null
          owner_id?: string | null
          tao_luc?: string
          ten?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "chien_dich_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chien_dich_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chien_dich_nguon_id_fkey"
            columns: ["nguon_id"]
            isOneToOne: false
            referencedRelation: "nguon_lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chien_dich_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      cho_lam: {
        Row: {
          chi_nhanh_id: string
          hoat_dong: boolean
          id: string
          khu: string | null
          suc_chua: number
          tao_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          chi_nhanh_id: string
          hoat_dong?: boolean
          id?: string
          khu?: string | null
          suc_chua?: number
          tao_luc?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          chi_nhanh_id?: string
          hoat_dong?: boolean
          id?: string
          khu?: string | null
          suc_chua?: number
          tao_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: [
          {
            foreignKeyName: "cho_lam_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      thiet_bi: {
        Row: {
          chi_nhanh_id: string
          hoat_dong: boolean
          id: string
          so_luong: number
          tao_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          chi_nhanh_id: string
          hoat_dong?: boolean
          id?: string
          so_luong?: number
          tao_luc?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          chi_nhanh_id?: string
          hoat_dong?: boolean
          id?: string
          so_luong?: number
          tao_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: [
          {
            foreignKeyName: "thiet_bi_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      dich_vu_thiet_bi: {
        Row: {
          dich_vu_id: string
          thiet_bi_id: string
        }
        Insert: {
          dich_vu_id: string
          thiet_bi_id: string
        }
        Update: {
          dich_vu_id?: string
          thiet_bi_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dich_vu_thiet_bi_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dich_vu_thiet_bi_thiet_bi_id_fkey"
            columns: ["thiet_bi_id"]
            isOneToOne: false
            referencedRelation: "thiet_bi"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_cam_ket: {
        Row: {
          anh_chu_ky: string
          chi_nhanh_id: string
          dich_vu_id: string
          id: string
          khach_id: string
          ky_luc: string
          luot_id: string
          nguoi_lam_chung_id: string
          noi_dung: string
          phien_ban: number
          tao_boi: string | null
          tao_luc: string
        }
        Insert: {
          anh_chu_ky: string
          chi_nhanh_id?: string
          dich_vu_id?: string
          id?: string
          khach_id?: string
          ky_luc?: string
          luot_id: string
          nguoi_lam_chung_id: string
          noi_dung: string
          phien_ban: number
          tao_boi?: string | null
          tao_luc?: string
        }
        Update: {
          anh_chu_ky?: string
          chi_nhanh_id?: string
          dich_vu_id?: string
          id?: string
          khach_id?: string
          ky_luc?: string
          luot_id?: string
          nguoi_lam_chung_id?: string
          noi_dung?: string
          phien_ban?: number
          tao_boi?: string | null
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_cam_ket_luot_id_fkey"
            columns: ["luot_id"]
            isOneToOne: false
            referencedRelation: "buoi_cho_lam"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cam_ket_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cam_ket_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cam_ket_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cam_ket_nguoi_lam_chung_id_fkey"
            columns: ["nguoi_lam_chung_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cam_ket_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      chuc_danh_dm: {
        Row: {
          hoat_dong: boolean
          id: string
          nhap_dot: string | null
          ten: string
          thu_tu: number
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          nhap_dot?: string | null
          ten: string
          thu_tu?: number
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          nhap_dot?: string | null
          ten?: string
          thu_tu?: number
        }
        Relationships: [
          {
            foreignKeyName: "chuc_danh_dm_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      cong_no_ghi_chu_kt: {
        Row: {
          cap_nhat_luc: string
          hoa_don_id: string
          nguoi_id: string | null
          phuong_an: string | null
          thuc_te: string | null
        }
        Insert: {
          cap_nhat_luc?: string
          hoa_don_id: string
          nguoi_id?: string | null
          phuong_an?: string | null
          thuc_te?: string | null
        }
        Update: {
          cap_nhat_luc?: string
          hoa_don_id?: string
          nguoi_id?: string | null
          phuong_an?: string | null
          thuc_te?: string | null
        }
        Relationships: []
      }
      cong_no_goi_nhac: {
        Row: { id: string; hoa_don_id: string; nhan_vien_id: string; ket_qua: string; hen_tra_moi: string | null; ghi_chu: string | null; luc: string }
        Insert: { id?: string; hoa_don_id: string; nhan_vien_id: string; ket_qua: string; hen_tra_moi?: string | null; ghi_chu?: string | null; luc?: string }
        Update: { id?: string; hoa_don_id?: string; nhan_vien_id?: string; ket_qua?: string; hen_tra_moi?: string | null; ghi_chu?: string | null; luc?: string }
        Relationships: []
      }
      nhac_no_tuan: {
        Row: { nhan_vien_id: string; tuan: string; so_khach: number; so_hd: number; tong: number; tao_luc: string }
        Insert: { nhan_vien_id: string; tuan: string; so_khach: number; so_hd: number; tong: number; tao_luc?: string }
        Update: { nhan_vien_id?: string; tuan?: string; so_khach?: number; so_hd?: number; tong?: number; tao_luc?: string }
        Relationships: []
      }
      phieu_coc_bm08: {
        Row: { id: string; phieu_coc_id: string; ten_goi: string; gia_goi: number; ghi_chu: string | null; nguoi_id: string; luc: string }
        Insert: { id?: string; phieu_coc_id: string; ten_goi: string; gia_goi: number; ghi_chu?: string | null; nguoi_id: string; luc?: string }
        Update: { id?: string; phieu_coc_id?: string; ten_goi?: string; gia_goi?: number; ghi_chu?: string | null; nguoi_id?: string; luc?: string }
        Relationships: []
      }
      tra_gop_lich: {
        Row: { id: string; hoa_don_id: string; khach_id: string; chi_nhanh_id: string; so_ky: number; no_lap: number; thu_lap: number; xoa_lap: number; ghi_chu: string | null; tao_boi: string; tao_luc: string; huy_luc: string | null; huy_boi: string | null; ly_do_huy: string | null }
        Insert: { id?: string; hoa_don_id: string; khach_id: string; chi_nhanh_id: string; so_ky: number; no_lap: number; thu_lap: number; xoa_lap: number; ghi_chu?: string | null; tao_boi: string; tao_luc?: string; huy_luc?: string | null; huy_boi?: string | null; ly_do_huy?: string | null }
        Update: { id?: string; hoa_don_id?: string; khach_id?: string; chi_nhanh_id?: string; so_ky?: number; no_lap?: number; thu_lap?: number; xoa_lap?: number; ghi_chu?: string | null; tao_boi?: string; tao_luc?: string; huy_luc?: string | null; huy_boi?: string | null; ly_do_huy?: string | null }
        Relationships: []
      }
      tra_gop_ky: {
        Row: { lich_id: string; ky: number; den_han: string; so_tien: number }
        Insert: { lich_id: string; ky: number; den_han: string; so_tien: number }
        Update: { lich_id?: string; ky?: number; den_han?: string; so_tien?: number }
        Relationships: []
      }
      nhac_tra_gop_ngay: {
        Row: { ngay: string; loai: string; doi_tuong_id: string; so_khach: number; so_ky: number; so_qua_han: number; tong: number; tao_luc: string }
        Insert: { ngay: string; loai: string; doi_tuong_id: string; so_khach: number; so_ky: number; so_qua_han: number; tong: number; tao_luc?: string }
        Update: { ngay?: string; loai?: string; doi_tuong_id?: string; so_khach?: number; so_ky?: number; so_qua_han?: number; tong?: number; tao_luc?: string }
        Relationships: []
      }
      cong_no_khach_xu_ly: {
        Row: {
          cap_nhat_luc: string
          ghi_chu: string | null
          hen_tra: string | null
          hoa_don_id: string
          nguoi_id: string
          nguoi_phu_trach_id: string | null
          trang_thai: string
        }
        Insert: {
          cap_nhat_luc?: string
          ghi_chu?: string | null
          hen_tra?: string | null
          hoa_don_id: string
          nguoi_id: string
          nguoi_phu_trach_id?: string | null
          trang_thai: string
        }
        Update: {
          cap_nhat_luc?: string
          ghi_chu?: string | null
          hen_tra?: string | null
          hoa_don_id?: string
          nguoi_id?: string
          nguoi_phu_trach_id?: string | null
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "cong_no_khach_xu_ly_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: true
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cong_no_khach_xu_ly_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: true
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "cong_no_khach_xu_ly_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: true
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "cong_no_khach_xu_ly_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cong_no_khach_xu_ly_nguoi_phu_trach_id_fkey"
            columns: ["nguoi_phu_trach_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      cong_viec: {
        Row: {
          danh_gia: string
          danh_gia_boi: string | null
          danh_gia_ghi_chu: string | null
          danh_gia_luc: string | null
          han: string | null
          han_gio: string | null
          hoan_thanh_luc: string | null
          id: string
          ket_luc: string | null
          ket_ly_do: string | null
          ket_nguoi_id: string | null
          ket_qua: string | null
          mo_ta: string | null
          nguoi_giao_id: string
          nguoi_nhan_id: string
          san_pham: string | null
          tao_luc: string
          tc_do_duoc: boolean
          tc_dung_duoc: boolean
          tc_lam_duoc: boolean
          tc_thay_duoc: boolean
          tieu_chi_xong: string | null
          tieu_de: string
          trang_thai: string
          uu_tien: string
        }
        Insert: {
          danh_gia?: string
          danh_gia_boi?: string | null
          danh_gia_ghi_chu?: string | null
          danh_gia_luc?: string | null
          han?: string | null
          han_gio?: string | null
          hoan_thanh_luc?: string | null
          id?: string
          ket_luc?: string | null
          ket_ly_do?: string | null
          ket_nguoi_id?: string | null
          ket_qua?: string | null
          mo_ta?: string | null
          nguoi_giao_id: string
          nguoi_nhan_id: string
          san_pham?: string | null
          tao_luc?: string
          tc_do_duoc?: boolean
          tc_dung_duoc?: boolean
          tc_lam_duoc?: boolean
          tc_thay_duoc?: boolean
          tieu_chi_xong?: string | null
          tieu_de: string
          trang_thai?: string
          uu_tien?: string
        }
        Update: {
          danh_gia?: string
          danh_gia_boi?: string | null
          danh_gia_ghi_chu?: string | null
          danh_gia_luc?: string | null
          han?: string | null
          han_gio?: string | null
          hoan_thanh_luc?: string | null
          id?: string
          ket_luc?: string | null
          ket_ly_do?: string | null
          ket_nguoi_id?: string | null
          ket_qua?: string | null
          mo_ta?: string | null
          nguoi_giao_id?: string
          nguoi_nhan_id?: string
          san_pham?: string | null
          tao_luc?: string
          tc_do_duoc?: boolean
          tc_dung_duoc?: boolean
          tc_lam_duoc?: boolean
          tc_thay_duoc?: boolean
          tieu_chi_xong?: string | null
          tieu_de?: string
          trang_thai?: string
          uu_tien?: string
        }
        Relationships: [
          {
            foreignKeyName: "cong_viec_nguoi_giao_id_fkey"
            columns: ["nguoi_giao_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cong_viec_nguoi_nhan_id_fkey"
            columns: ["nguoi_nhan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_anh: {
        Row: {
          da_rut: boolean
          ghi_chu: string | null
          hieu_luc_den: string | null
          id: string
          khach_id: string
          loai: string
          ngay_ky: string
          nguoi_id: string
          pham_vi_kenh: string | null
          rut_luc: string | null
          tao_luc: string
          van_ban_id: string | null
        }
        Insert: {
          da_rut?: boolean
          ghi_chu?: string | null
          hieu_luc_den?: string | null
          id?: string
          khach_id: string
          loai: string
          ngay_ky: string
          nguoi_id: string
          pham_vi_kenh?: string | null
          rut_luc?: string | null
          tao_luc?: string
          van_ban_id?: string | null
        }
        Update: {
          da_rut?: boolean
          ghi_chu?: string | null
          hieu_luc_den?: string | null
          id?: string
          khach_id?: string
          loai?: string
          ngay_ky?: string
          nguoi_id?: string
          pham_vi_kenh?: string | null
          rut_luc?: string | null
          tao_luc?: string
          van_ban_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_anh_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_anh_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_anh_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_anh_van_ban_id_fkey"
            columns: ["van_ban_id"]
            isOneToOne: false
            referencedRelation: "van_ban"
            referencedColumns: ["id"]
          },
        ]
      }
      cua_hang: {
        Row: {
          cap_nhat_luc: string
          dia_chi: string | null
          dien_thoai: string | null
          email: string | null
          gio_lam_viec: Json
          id: number
          ma_so_thue: string | null
          ten_phap_nhan: string | null
          ten_thuong_hieu: string
          website: string | null
        }
        Insert: {
          cap_nhat_luc?: string
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          gio_lam_viec?: Json
          id?: number
          ma_so_thue?: string | null
          ten_phap_nhan?: string | null
          ten_thuong_hieu?: string
          website?: string | null
        }
        Update: {
          cap_nhat_luc?: string
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          gio_lam_viec?: Json
          id?: number
          ma_so_thue?: string | null
          ten_phap_nhan?: string | null
          ten_thuong_hieu?: string
          website?: string | null
        }
        Relationships: []
      }
      dang_ky_thong_bao: {
        Row: {
          auth: string
          endpoint: string
          gui_cuoi_luc: string | null
          id: string
          nhan_vien_id: string
          p256dh: string
          tao_luc: string
          thiet_bi: string | null
        }
        Insert: {
          auth: string
          endpoint: string
          gui_cuoi_luc?: string | null
          id?: string
          nhan_vien_id: string
          p256dh: string
          tao_luc?: string
          thiet_bi?: string | null
        }
        Update: {
          auth?: string
          endpoint?: string
          gui_cuoi_luc?: string | null
          id?: string
          nhan_vien_id?: string
          p256dh?: string
          tao_luc?: string
          thiet_bi?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dang_ky_thong_bao_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      dang_tin_kenh: {
        Row: {
          chi_phi: number
          ghi_chu: string | null
          id: string
          kenh: string
          link_bai: string | null
          ngay_dang: string
          tao_luc: string
          tin_id: string
          trang_thai: string
        }
        Insert: {
          chi_phi?: number
          ghi_chu?: string | null
          id?: string
          kenh: string
          link_bai?: string | null
          ngay_dang?: string
          tao_luc?: string
          tin_id: string
          trang_thai?: string
        }
        Update: {
          chi_phi?: number
          ghi_chu?: string | null
          id?: string
          kenh?: string
          link_bai?: string | null
          ngay_dang?: string
          tao_luc?: string
          tin_id?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "dang_tin_kenh_tin_id_fkey"
            columns: ["tin_id"]
            isOneToOne: false
            referencedRelation: "tin_tuyen_dung"
            referencedColumns: ["id"]
          },
        ]
      }
      danh_thuc_dot: {
        Row: {
          chi_nhanh_id: string | null
          den_ngay: number | null
          dong_boi: string | null
          dong_luc: string | null
          id: string
          ma: string
          ngay_bat_dau: string
          nhom_id: string | null
          so_khach: number
          tao_boi: string | null
          tao_luc: string
          ten: string
          tu_ngay: number
        }
        Insert: {
          chi_nhanh_id?: string | null
          den_ngay?: number | null
          dong_boi?: string | null
          dong_luc?: string | null
          id?: string
          ma: string
          ngay_bat_dau?: string
          nhom_id?: string | null
          so_khach?: number
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          tu_ngay: number
        }
        Update: {
          chi_nhanh_id?: string | null
          den_ngay?: number | null
          dong_boi?: string | null
          dong_luc?: string | null
          id?: string
          ma?: string
          ngay_bat_dau?: string
          nhom_id?: string | null
          so_khach?: number
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          tu_ngay?: number
        }
        Relationships: []
      }
      danh_thuc_khach: {
        Row: {
          cuoi: string | null
          dot_id: string
          khach_id: string
          nguoi_goi_id: string | null
          so_ngay_ngu: number | null
        }
        Insert: {
          cuoi?: string | null
          dot_id: string
          khach_id: string
          nguoi_goi_id?: string | null
          so_ngay_ngu?: number | null
        }
        Update: {
          cuoi?: string | null
          dot_id?: string
          khach_id?: string
          nguoi_goi_id?: string | null
          so_ngay_ngu?: number | null
        }
        Relationships: []
      }
      dong_bo_nhip: {
        Row: {
          chi_tiet: Json | null
          lan_chay: string
          lan_ok: string | null
          loi: string | null
          ten: string
        }
        Insert: {
          chi_tiet?: Json | null
          lan_chay?: string
          lan_ok?: string | null
          loi?: string | null
          ten: string
        }
        Update: {
          chi_tiet?: Json | null
          lan_chay?: string
          lan_ok?: string | null
          loi?: string | null
          ten?: string
        }
        Relationships: []
      }
      danh_gia_nhan_vien: {
        Row: {
          diem: number
          hoa_don_id: string
          id: string
          nguoi_ghi_id: string | null
          nhan_vien_id: string
          sua_luc: string | null
          tao_luc: string
          y_kien: string | null
        }
        Insert: {
          diem: number
          hoa_don_id: string
          id?: string
          nguoi_ghi_id?: string | null
          nhan_vien_id: string
          sua_luc?: string | null
          tao_luc?: string
          y_kien?: string | null
        }
        Update: {
          diem?: number
          hoa_don_id?: string
          id?: string
          nguoi_ghi_id?: string | null
          nhan_vien_id?: string
          sua_luc?: string | null
          tao_luc?: string
          y_kien?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "danh_gia_nhan_vien_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_nhan_vien_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "danh_gia_nhan_vien_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "danh_gia_nhan_vien_nguoi_ghi_id_fkey"
            columns: ["nguoi_ghi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_nhan_vien_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      danh_gia_sau_dieu_tri: {
        Row: {
          chi_nhanh_id: string | null
          ghi_chu: string | null
          hoa_don_id: string | null
          id: string
          ket_qua: string
          khach_id: string
          khieu_nai_id: string | null
          lich_hen_id: string | null
          ly_do: string | null
          nguoi_ghi_id: string | null
          sua_luc: string | null
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          ghi_chu?: string | null
          hoa_don_id?: string | null
          id?: string
          ket_qua: string
          khach_id: string
          khieu_nai_id?: string | null
          lich_hen_id?: string | null
          ly_do?: string | null
          nguoi_ghi_id?: string | null
          sua_luc?: string | null
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string | null
          ghi_chu?: string | null
          hoa_don_id?: string | null
          id?: string
          ket_qua?: string
          khach_id?: string
          khieu_nai_id?: string | null
          lich_hen_id?: string | null
          ly_do?: string | null
          nguoi_ghi_id?: string | null
          sua_luc?: string | null
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_khieu_nai_id_fkey"
            columns: ["khieu_nai_id"]
            isOneToOne: false
            referencedRelation: "khieu_nai"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_lich_hen_id_fkey"
            columns: ["lich_hen_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "danh_gia_sau_dieu_tri_nguoi_ghi_id_fkey"
            columns: ["nguoi_ghi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      de_xuat_buoc_duyet: {
        Row: {
          de_xuat_id: string
          du_phong_vai_tro: string[]
          ghi_chu: string | null
          han_xu_ly: string | null
          id: string
          kiem_han_muc: boolean
          luc: string | null
          nguoi_duyet_gia_tri: string | null
          nguoi_duyet_loai: string
          nguoi_id: string | null
          sla_ngay: number
          ten: string
          thu_tu: number
          trang_thai: string
          duyet_thay: boolean
        }
        Insert: {
          de_xuat_id: string
          du_phong_vai_tro?: string[]
          ghi_chu?: string | null
          han_xu_ly?: string | null
          id?: string
          kiem_han_muc?: boolean
          luc?: string | null
          nguoi_duyet_gia_tri?: string | null
          nguoi_duyet_loai: string
          nguoi_id?: string | null
          sla_ngay?: number
          ten: string
          thu_tu: number
          trang_thai?: string
          duyet_thay?: boolean
        }
        Update: {
          de_xuat_id?: string
          du_phong_vai_tro?: string[]
          ghi_chu?: string | null
          han_xu_ly?: string | null
          id?: string
          kiem_han_muc?: boolean
          luc?: string | null
          nguoi_duyet_gia_tri?: string | null
          nguoi_duyet_loai?: string
          nguoi_id?: string | null
          sla_ngay?: number
          ten?: string
          thu_tu?: number
          trang_thai?: string
          duyet_thay?: boolean
        }
        Relationships: []
      }
      quy_trinh_duyet: {
        Row: {
          cap_nhat_boi: string | null
          cap_nhat_luc: string
          hoat_dong: boolean
          ma: string
          ma_lark: string | null
          mo_ta: string | null
          ten: string
        }
        Insert: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string
          hoat_dong?: boolean
          ma: string
          ma_lark?: string | null
          mo_ta?: string | null
          ten: string
        }
        Update: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string
          hoat_dong?: boolean
          ma?: string
          ma_lark?: string | null
          mo_ta?: string | null
          ten?: string
        }
        Relationships: []
      }
      quy_trinh_duyet_buoc: {
        Row: {
          du_phong_vai_tro: string[]
          id: string
          kiem_han_muc: boolean
          nguoi_duyet_gia_tri: string | null
          nguoi_duyet_loai: string
          nguong_quy_tac: string | null
          quy_trinh_ma: string
          sla_ngay: number
          ten: string
          thu_tu: number
        }
        Insert: {
          du_phong_vai_tro?: string[]
          id?: string
          kiem_han_muc?: boolean
          nguoi_duyet_gia_tri?: string | null
          nguoi_duyet_loai: string
          nguong_quy_tac?: string | null
          quy_trinh_ma: string
          sla_ngay?: number
          ten: string
          thu_tu: number
        }
        Update: {
          du_phong_vai_tro?: string[]
          id?: string
          kiem_han_muc?: boolean
          nguoi_duyet_gia_tri?: string | null
          nguoi_duyet_loai?: string
          nguong_quy_tac?: string | null
          quy_trinh_ma?: string
          sla_ngay?: number
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      quy_trinh_duyet_nhat_ky: {
        Row: {
          hanh_dong: string
          id: string
          luc: string
          ly_do: string | null
          nguoi_id: string
          quy_trinh_ma: string | null
          sau: Json | null
          truoc: Json | null
        }
        Insert: {
          hanh_dong: string
          id?: string
          luc?: string
          ly_do?: string | null
          nguoi_id: string
          quy_trinh_ma?: string | null
          sau?: Json | null
          truoc?: Json | null
        }
        Update: {
          hanh_dong?: string
          id?: string
          luc?: string
          ly_do?: string | null
          nguoi_id?: string
          quy_trinh_ma?: string | null
          sau?: Json | null
          truoc?: Json | null
        }
        Relationships: []
      }
      de_xuat_lich_su: {
        Row: { buoc_ten: string | null; de_xuat_id: string; ghi_chu: string | null; hanh_dong: string; id: string; luc: string; nguoi_id: string | null }
        Insert: { buoc_ten?: string | null; de_xuat_id: string; ghi_chu?: string | null; hanh_dong: string; id?: string; luc?: string; nguoi_id?: string | null }
        Update: { buoc_ten?: string | null; de_xuat_id?: string; ghi_chu?: string | null; hanh_dong?: string; id?: string; luc?: string; nguoi_id?: string | null }
        Relationships: []
      }
      tai_khoan_ke_toan: {
        Row: { hoat_dong: boolean; nhom: string; so_hieu: string; ten: string }
        Insert: { hoat_dong?: boolean; nhom: string; so_hieu: string; ten: string }
        Update: { hoat_dong?: boolean; nhom?: string; so_hieu?: string; ten?: string }
        Relationships: []
      }
      tai_khoan_so_du_nhat_ky: {
        Row: { ngay_sau: string | null; ngay_truoc: string | null; id: string; ly_do: string; luc: string; nguoi_id: string; tai_khoan_id: string; sau: number; truoc: number }
        Insert: { ngay_sau?: string | null; ngay_truoc?: string | null; id?: string; ly_do: string; luc?: string; nguoi_id: string; tai_khoan_id: string; sau: number; truoc: number }
        Update: { ngay_sau?: string | null; ngay_truoc?: string | null; id?: string; ly_do?: string; luc?: string; nguoi_id?: string; tai_khoan_id?: string; sau?: number; truoc?: number }
        Relationships: []
      }
      quy_so_du_nhat_ky: {
        Row: { ngay_sau: string | null; ngay_truoc: string | null; id: string; ly_do: string; luc: string; nguoi_id: string; quy_id: string; sau: number; truoc: number }
        Insert: { ngay_sau?: string | null; ngay_truoc?: string | null; id?: string; ly_do: string; luc?: string; nguoi_id: string; quy_id: string; sau: number; truoc: number }
        Update: { ngay_sau?: string | null; ngay_truoc?: string | null; id?: string; ly_do?: string; luc?: string; nguoi_id?: string; quy_id?: string; sau?: number; truoc?: number }
        Relationships: []
      }
      de_xuat: {
        Row: {
          loai_thu_chi_id: string | null
          khoan_chi: string | null
          hinh_thuc_chi: string | null
          phan_loai_vat: string | null
          hang_muc: Json | null
          but_toan: Json | null
          ngay_du_kien_chi: string | null
          dong_ho_so_luc: string | null
          nguoi_dong_ho_so_id: string | null
          lan_gui: number
          bo_phan: string | null
          chu_tai_khoan: string | null
          link_dinh_kem: string | null
          ngan_hang: string | null
          so_tai_khoan: string | null
          chi_nhanh_id: string
          de_xuat_goc_id: string | null
          doi_tuong: string | null
          don_mua_id: string | null
          duyet_luc: string | null
          han_duyet: string | null
          id: string
          ky_luong_tru_id: string | null
          loai: string
          loai_tam_ung: string | null
          ly_do: string | null
          ly_do_hoan: string | null
          ma: string
          ngay_can_chi: string | null
          nguoi_duyet_id: string | null
          nguoi_gui_id: string
          noi_dung: string | null
          so_quy_id: string | null
          so_tien: number | null
          tao_luc: string
          tieu_de: string
          trang_thai: string
        }
        Insert: {
          loai_thu_chi_id?: string | null
          khoan_chi?: string | null
          hinh_thuc_chi?: string | null
          phan_loai_vat?: string | null
          hang_muc?: Json | null
          but_toan?: Json | null
          ngay_du_kien_chi?: string | null
          dong_ho_so_luc?: string | null
          nguoi_dong_ho_so_id?: string | null
          lan_gui?: number
          bo_phan?: string | null
          chu_tai_khoan?: string | null
          link_dinh_kem?: string | null
          ngan_hang?: string | null
          so_tai_khoan?: string | null
          chi_nhanh_id: string
          de_xuat_goc_id?: string | null
          doi_tuong?: string | null
          don_mua_id?: string | null
          duyet_luc?: string | null
          han_duyet?: string | null
          id?: string
          ky_luong_tru_id?: string | null
          loai: string
          loai_tam_ung?: string | null
          ly_do?: string | null
          ly_do_hoan?: string | null
          ma: string
          ngay_can_chi?: string | null
          nguoi_duyet_id?: string | null
          nguoi_gui_id: string
          noi_dung?: string | null
          so_quy_id?: string | null
          so_tien?: number | null
          tao_luc?: string
          tieu_de: string
          trang_thai?: string
        }
        Update: {
          loai_thu_chi_id?: string | null
          khoan_chi?: string | null
          hinh_thuc_chi?: string | null
          phan_loai_vat?: string | null
          hang_muc?: Json | null
          but_toan?: Json | null
          ngay_du_kien_chi?: string | null
          dong_ho_so_luc?: string | null
          nguoi_dong_ho_so_id?: string | null
          lan_gui?: number
          bo_phan?: string | null
          chu_tai_khoan?: string | null
          link_dinh_kem?: string | null
          ngan_hang?: string | null
          so_tai_khoan?: string | null
          chi_nhanh_id?: string
          de_xuat_goc_id?: string | null
          doi_tuong?: string | null
          don_mua_id?: string | null
          duyet_luc?: string | null
          han_duyet?: string | null
          id?: string
          ky_luong_tru_id?: string | null
          loai?: string
          loai_tam_ung?: string | null
          ly_do?: string | null
          ly_do_hoan?: string | null
          ma?: string
          ngay_can_chi?: string | null
          nguoi_duyet_id?: string | null
          nguoi_gui_id?: string
          noi_dung?: string | null
          so_quy_id?: string | null
          so_tien?: number | null
          tao_luc?: string
          tieu_de?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "de_xuat_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "de_xuat_de_xuat_goc_id_fkey"
            columns: ["de_xuat_goc_id"]
            isOneToOne: false
            referencedRelation: "de_xuat"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "de_xuat_don_mua_id_fkey"
            columns: ["don_mua_id"]
            isOneToOne: false
            referencedRelation: "don_mua"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "de_xuat_ky_luong_tru_fk"
            columns: ["ky_luong_tru_id"]
            isOneToOne: false
            referencedRelation: "ky_luong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "de_xuat_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "de_xuat_nguoi_gui_id_fkey"
            columns: ["nguoi_gui_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "de_xuat_so_quy_id_fkey"
            columns: ["so_quy_id"]
            isOneToOne: false
            referencedRelation: "so_quy"
            referencedColumns: ["id"]
          },
        ]
      }
      dem_ma: {
        Row: {
          khoa: string
          so: number
        }
        Insert: {
          khoa: string
          so?: number
        }
        Update: {
          khoa?: string
          so?: number
        }
        Relationships: []
      }
      dich_vu: {
        Row: {
          gia_khuyen_mai: number | null
          gia_toi_thieu: number | null
          ten_en: string | null
          mo_ta: string | null
          anh: string | null
          doi_tuong: string
          cho_sua_gia: boolean
          chong_chi_dinh_thai: boolean
          cam_ket_noi_dung: string | null
          cam_ket_phien_ban: number
          xam_lan: boolean
          in_gio_phuc_vu: boolean
          khoang_cach_ngay: number | null
          tai_kham_sau_ngay: number | null
          vat_loai: string | null
          noi_hien_thi: string
          chi_nhanh_ids: string[] | null
          dat_online: boolean
          don_vi_tinh: string
          gia: number
          gia_von: number
          hoat_dong: boolean
          id: string
          ma: string
          nhom_id: string
          sh_id: number | null
          tao_luc: string
          ten: string
          thoi_luong_phut: number
          vat_pct: number
        }
        Insert: {
          gia_khuyen_mai?: number | null
          gia_toi_thieu?: number | null
          ten_en?: string | null
          mo_ta?: string | null
          anh?: string | null
          doi_tuong?: string
          cho_sua_gia?: boolean
          chong_chi_dinh_thai?: boolean
          cam_ket_noi_dung?: string | null
          cam_ket_phien_ban?: number
          xam_lan?: boolean
          in_gio_phuc_vu?: boolean
          khoang_cach_ngay?: number | null
          tai_kham_sau_ngay?: number | null
          vat_loai?: string | null
          noi_hien_thi?: string
          chi_nhanh_ids?: string[] | null
          dat_online?: boolean
          don_vi_tinh?: string
          gia?: number
          gia_von?: number
          hoat_dong?: boolean
          id?: string
          ma: string
          nhom_id: string
          sh_id?: number | null
          tao_luc?: string
          ten: string
          thoi_luong_phut?: number
          vat_pct?: number
        }
        Update: {
          gia_khuyen_mai?: number | null
          gia_toi_thieu?: number | null
          ten_en?: string | null
          mo_ta?: string | null
          anh?: string | null
          doi_tuong?: string
          cho_sua_gia?: boolean
          chong_chi_dinh_thai?: boolean
          cam_ket_noi_dung?: string | null
          cam_ket_phien_ban?: number
          xam_lan?: boolean
          in_gio_phuc_vu?: boolean
          khoang_cach_ngay?: number | null
          tai_kham_sau_ngay?: number | null
          vat_loai?: string | null
          noi_hien_thi?: string
          chi_nhanh_ids?: string[] | null
          dat_online?: boolean
          don_vi_tinh?: string
          gia?: number
          gia_von?: number
          hoat_dong?: boolean
          id?: string
          ma?: string
          nhom_id?: string
          sh_id?: number | null
          tao_luc?: string
          ten?: string
          thoi_luong_phut?: number
          vat_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "dich_vu_nhom_id_fkey"
            columns: ["nhom_id"]
            isOneToOne: false
            referencedRelation: "dich_vu_nhom"
            referencedColumns: ["id"]
          },
        ]
      }
      dich_vu_tuy_chon_gia: {
        Row: {
          dich_vu_id: string
          gia_cong_them: number
          id: string
          loai: string
          nhan_vien_id: string | null
          tao_luc: string
          ten: string | null
          thu_tu: number
        }
        Insert: {
          dich_vu_id: string
          gia_cong_them?: number
          id?: string
          loai: string
          nhan_vien_id?: string | null
          tao_luc?: string
          ten?: string | null
          thu_tu?: number
        }
        Update: {
          dich_vu_id?: string
          gia_cong_them?: number
          id?: string
          loai?: string
          nhan_vien_id?: string | null
          tao_luc?: string
          ten?: string | null
          thu_tu?: number
        }
        Relationships: []
      }
      dich_vu_nhom: {
        Row: {
          id: string
          kieu_bao_hanh: string
          ten: string
          thu_tu: number
        }
        Insert: {
          id?: string
          kieu_bao_hanh?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          id?: string
          kieu_bao_hanh?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      dieu_chinh_phep: {
        Row: {
          id: string
          ly_do: string
          nam: number
          nguoi_id: string
          nhan_vien_id: string
          nhap_dot: string | null
          so_ngay: number
          tao_luc: string
        }
        Insert: {
          id?: string
          ly_do: string
          nam: number
          nguoi_id: string
          nhan_vien_id: string
          nhap_dot?: string | null
          so_ngay: number
          tao_luc?: string
        }
        Update: {
          id?: string
          ly_do?: string
          nam?: number
          nguoi_id?: string
          nhan_vien_id?: string
          nhap_dot?: string | null
          so_ngay?: number
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "dieu_chinh_phep_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dieu_chinh_phep_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dieu_chinh_phep_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      dieu_kien_luong: {
        Row: {
          an_ca_ngay: number
          cam_ket_08: boolean | null
          chuc_danh: string | null
          dong_bh: boolean
          dong_phuc_cap: number
          ghi_chu: string | null
          he_so_luong: number | null
          hieu_luc_tu: string
          id: string
          khung_lam_viec: string | null
          loai_thay_doi: string | null
          luong_co_ban: number
          luong_dong_bh: number
          luong_thoa_thuan: number | null
          ngay_thong_bao_review: string | null
          nguoi_id: string | null
          nha_o_cap: number
          nhan_vien_id: string
          nhap_dot: string | null
          phong_ban_id: string | null
          phu_cap_khac: number | null
          phu_cap_truc_ca: number | null
          quy_nhan_vien: number | null
          so_npt: number
          so_quyet_dinh: string | null
          tao_luc: string
          thu_nhap_chuc_danh: number | null
          thuong_hieu_qua: number | null
          tinh_trang: string
          ty_le_thu_viec: number
          vi_tri: string | null
        }
        Insert: {
          an_ca_ngay?: number
          cam_ket_08?: boolean | null
          chuc_danh?: string | null
          dong_bh?: boolean
          dong_phuc_cap?: number
          ghi_chu?: string | null
          he_so_luong?: number | null
          hieu_luc_tu: string
          id?: string
          khung_lam_viec?: string | null
          loai_thay_doi?: string | null
          luong_co_ban?: number
          luong_dong_bh?: number
          luong_thoa_thuan?: number | null
          ngay_thong_bao_review?: string | null
          nguoi_id?: string | null
          nha_o_cap?: number
          nhan_vien_id: string
          nhap_dot?: string | null
          phong_ban_id?: string | null
          phu_cap_khac?: number | null
          phu_cap_truc_ca?: number | null
          quy_nhan_vien?: number | null
          so_npt?: number
          so_quyet_dinh?: string | null
          tao_luc?: string
          thu_nhap_chuc_danh?: number | null
          thuong_hieu_qua?: number | null
          tinh_trang?: string
          ty_le_thu_viec?: number
          vi_tri?: string | null
        }
        Update: {
          an_ca_ngay?: number
          cam_ket_08?: boolean | null
          chuc_danh?: string | null
          dong_bh?: boolean
          dong_phuc_cap?: number
          ghi_chu?: string | null
          he_so_luong?: number | null
          hieu_luc_tu?: string
          id?: string
          khung_lam_viec?: string | null
          loai_thay_doi?: string | null
          luong_co_ban?: number
          luong_dong_bh?: number
          luong_thoa_thuan?: number | null
          ngay_thong_bao_review?: string | null
          nguoi_id?: string | null
          nha_o_cap?: number
          nhan_vien_id?: string
          nhap_dot?: string | null
          phong_ban_id?: string | null
          phu_cap_khac?: number | null
          phu_cap_truc_ca?: number | null
          quy_nhan_vien?: number | null
          so_npt?: number
          so_quyet_dinh?: string | null
          tao_luc?: string
          thu_nhap_chuc_danh?: number | null
          thuong_hieu_qua?: number | null
          tinh_trang?: string
          ty_le_thu_viec?: number
          vi_tri?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dieu_kien_luong_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dieu_kien_luong_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dieu_kien_luong_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "dieu_kien_luong_phong_ban_id_fkey"
            columns: ["phong_ban_id"]
            isOneToOne: false
            referencedRelation: "phong_ban"
            referencedColumns: ["id"]
          },
        ]
      }
      dinh_muc: {
        Row: {
          chon_theo_chi_dinh: boolean
          co_dinh: boolean
          dich_vu_id: string
          ghi_chu: string | null
          id: string
          san_pham_id: string
          so_luong: number
        }
        Insert: {
          chon_theo_chi_dinh?: boolean
          co_dinh?: boolean
          dich_vu_id: string
          ghi_chu?: string | null
          id?: string
          san_pham_id: string
          so_luong: number
        }
        Update: {
          chon_theo_chi_dinh?: boolean
          co_dinh?: boolean
          dich_vu_id?: string
          ghi_chu?: string | null
          id?: string
          san_pham_id?: string
          so_luong?: number
        }
        Relationships: [
          {
            foreignKeyName: "dinh_muc_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dinh_muc_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      doi_tac_gt: {
        Row: {
          tu_dang_ky: boolean
          dong_y_luc: string | null
          phien_ver: number
          vao_cong_luc: string | null
          ma_ref: string | null
          ten_hien_thi: string | null
          email: string | null
          gui_email: boolean
          dien_thoai: string | null
          hh_gia_tri: number
          hh_kieu: string
          khach_id: string | null
          loai_sh: string | null
          sh_id: number | null
          ghi_chu: string | null
          hoat_dong: boolean
          id: string
          loai: string
          ma: string
          ma_gioi_thieu: string
          tao_luc: string
          ten: string
        }
        Insert: {
          tu_dang_ky?: boolean
          dong_y_luc?: string | null
          phien_ver?: number
          vao_cong_luc?: string | null
          ma_ref?: string | null
          ten_hien_thi?: string | null
          email?: string | null
          gui_email?: boolean
          dien_thoai?: string | null
          hh_gia_tri?: number
          hh_kieu?: string
          khach_id?: string | null
          loai_sh?: string | null
          sh_id?: number | null
          ghi_chu?: string | null
          hoat_dong?: boolean
          id?: string
          loai?: string
          ma: string
          ma_gioi_thieu: string
          tao_luc?: string
          ten: string
        }
        Update: {
          tu_dang_ky?: boolean
          dong_y_luc?: string | null
          phien_ver?: number
          vao_cong_luc?: string | null
          ma_ref?: string | null
          ten_hien_thi?: string | null
          email?: string | null
          gui_email?: boolean
          dien_thoai?: string | null
          hh_gia_tri?: number
          hh_kieu?: string
          khach_id?: string | null
          loai_sh?: string | null
          sh_id?: number | null
          ghi_chu?: string | null
          hoat_dong?: boolean
          id?: string
          loai?: string
          ma?: string
          ma_gioi_thieu?: string
          tao_luc?: string
          ten?: string
        }
        Relationships: [
          {
            foreignKeyName: "doi_tac_gt_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
        ]
      }
      don_mua: {
        Row: {
          chi_nhanh_id: string
          duyet_luc: string | null
          ghi_chu: string | null
          id: string
          ly_do: string | null
          ly_do_ngoai_le_bao_gia: string | null
          ma: string
          ncc_id: string
          ngay_dat: string
          ngay_du_kien: string | null
          nguoi_duyet_id: string | null
          nguoi_tao_id: string
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          chi_nhanh_id: string
          duyet_luc?: string | null
          ghi_chu?: string | null
          id?: string
          ly_do?: string | null
          ly_do_ngoai_le_bao_gia?: string | null
          ma: string
          ncc_id: string
          ngay_dat?: string
          ngay_du_kien?: string | null
          nguoi_duyet_id?: string | null
          nguoi_tao_id: string
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          chi_nhanh_id?: string
          duyet_luc?: string | null
          ghi_chu?: string | null
          id?: string
          ly_do?: string | null
          ly_do_ngoai_le_bao_gia?: string | null
          ma?: string
          ncc_id?: string
          ngay_dat?: string
          ngay_du_kien?: string | null
          nguoi_duyet_id?: string | null
          nguoi_tao_id?: string
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "don_mua_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "don_mua_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "nha_cung_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "don_mua_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "v_cong_no_ncc"
            referencedColumns: ["ncc_id"]
          },
          {
            foreignKeyName: "don_mua_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "don_mua_nguoi_tao_id_fkey"
            columns: ["nguoi_tao_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      don_mua_dong: {
        Row: {
          da_nhan: number
          don_gia: number
          don_mua_id: string
          id: string
          san_pham_id: string
          so_luong: number
        }
        Insert: {
          da_nhan?: number
          don_gia?: number
          don_mua_id: string
          id?: string
          san_pham_id: string
          so_luong: number
        }
        Update: {
          da_nhan?: number
          don_gia?: number
          don_mua_id?: string
          id?: string
          san_pham_id?: string
          so_luong?: number
        }
        Relationships: [
          {
            foreignKeyName: "don_mua_dong_don_mua_id_fkey"
            columns: ["don_mua_id"]
            isOneToOne: false
            referencedRelation: "don_mua"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "don_mua_dong_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      dong_hoa_hong_goc: {
        Row: {
          dong_id: string
          gia_tri: number
          id: number
          kieu: string | null
          nhan_vien_id: string | null
          nhap_dot: string | null
          phan_tram: number | null
          sh_nhan_vien_id: number | null
          ten_nguoi: string | null
          vai: string
          vi_tri: number
        }
        Insert: {
          dong_id: string
          gia_tri?: number
          id?: never
          kieu?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          phan_tram?: number | null
          sh_nhan_vien_id?: number | null
          ten_nguoi?: string | null
          vai: string
          vi_tri?: number
        }
        Update: {
          dong_id?: string
          gia_tri?: number
          id?: never
          kieu?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          phan_tram?: number | null
          sh_nhan_vien_id?: number | null
          ten_nguoi?: string | null
          vai?: string
          vi_tri?: number
        }
        Relationships: [
          {
            foreignKeyName: "dong_hoa_hong_goc_dong_id_fkey"
            columns: ["dong_id"]
            isOneToOne: false
            referencedRelation: "hoa_don_dong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dong_hoa_hong_goc_dong_id_fkey"
            columns: ["dong_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["dong_id"]
          },
          {
            foreignKeyName: "dong_hoa_hong_goc_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dong_hoa_hong_goc_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      dong_nhan_vien: {
        Row: {
          dong_id: string
          nhan_vien_id: string
          nhap_dot: string | null
          ti_le: number
          vai: string
        }
        Insert: {
          dong_id: string
          nhan_vien_id: string
          nhap_dot?: string | null
          ti_le: number
          vai: string
        }
        Update: {
          dong_id?: string
          nhan_vien_id?: string
          nhap_dot?: string | null
          ti_le?: number
          vai?: string
        }
        Relationships: [
          {
            foreignKeyName: "dong_nhan_vien_dong_id_fkey"
            columns: ["dong_id"]
            isOneToOne: false
            referencedRelation: "hoa_don_dong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dong_nhan_vien_dong_id_fkey"
            columns: ["dong_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["dong_id"]
          },
          {
            foreignKeyName: "dong_nhan_vien_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dong_nhan_vien_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      goi_the: {
        Row: {
          gia_khuyen_mai: number | null
          gia_toi_thieu: number | null
          ten_en: string | null
          mo_ta: string | null
          mau_the: string | null
          han_tinh_tu: string
          nhom_id: string | null
          cho_sua_gia: boolean
          che_do_sua_so: string
          gia_tri_1_lan: number | null
          tu_tinh_gia_tri_1_lan: boolean
          giam_hh_theo_giam_gia: boolean
          ti_le_giam_hh: number
          noi_hien_thi: string
          gia: number
          gia_tri_the: number | null
          han_dung_ngay: number | null
          han_dung_thang: number | null
          thoi_gian_1_lan_phut: number | null
          hoat_dong: boolean
          id: string
          khoang_cach_ngay: number | null
          la_coc: boolean
          loai: string
          ma: string
          sh_id: number | null
          so_buoi: number | null
          ban_theo_buoi: boolean
          tao_luc: string
          ten: string
        }
        Insert: {
          gia_khuyen_mai?: number | null
          gia_toi_thieu?: number | null
          ten_en?: string | null
          mo_ta?: string | null
          mau_the?: string | null
          han_tinh_tu?: string
          nhom_id?: string | null
          cho_sua_gia?: boolean
          che_do_sua_so?: string
          gia_tri_1_lan?: number | null
          tu_tinh_gia_tri_1_lan?: boolean
          giam_hh_theo_giam_gia?: boolean
          ti_le_giam_hh?: number
          noi_hien_thi?: string
          gia: number
          gia_tri_the?: number | null
          han_dung_ngay?: number | null
          han_dung_thang?: number | null
          thoi_gian_1_lan_phut?: number | null
          hoat_dong?: boolean
          id?: string
          khoang_cach_ngay?: number | null
          loai: string
          ma: string
          sh_id?: number | null
          so_buoi?: number | null
          ban_theo_buoi?: boolean
          tao_luc?: string
          ten: string
        }
        Update: {
          gia_khuyen_mai?: number | null
          gia_toi_thieu?: number | null
          ten_en?: string | null
          mo_ta?: string | null
          mau_the?: string | null
          han_tinh_tu?: string
          nhom_id?: string | null
          cho_sua_gia?: boolean
          che_do_sua_so?: string
          gia_tri_1_lan?: number | null
          tu_tinh_gia_tri_1_lan?: boolean
          giam_hh_theo_giam_gia?: boolean
          ti_le_giam_hh?: number
          noi_hien_thi?: string
          gia?: number
          gia_tri_the?: number | null
          han_dung_ngay?: number | null
          han_dung_thang?: number | null
          thoi_gian_1_lan_phut?: number | null
          hoat_dong?: boolean
          id?: string
          khoang_cach_ngay?: number | null
          la_coc?: boolean
          loai?: string
          ma?: string
          sh_id?: number | null
          so_buoi?: number | null
          ban_theo_buoi?: boolean
          tao_luc?: string
          ten?: string
        }
        Relationships: []
      }
      goi_the_nhom: {
        Row: {
          id: string
          mac_dinh: boolean
          tao_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          id?: string
          mac_dinh?: boolean
          tao_luc?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          id?: string
          mac_dinh?: boolean
          tao_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      goi_the_dich_vu: {
        Row: {
          dich_vu_id: string
          goi_id: string
          la_tang: boolean
        }
        Insert: {
          dich_vu_id: string
          goi_id: string
          la_tang?: boolean
        }
        Update: {
          dich_vu_id?: string
          goi_id?: string
          la_tang?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "goi_the_dich_vu_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goi_the_dich_vu_goi_id_fkey"
            columns: ["goi_id"]
            isOneToOne: false
            referencedRelation: "goi_the"
            referencedColumns: ["id"]
          },
        ]
      }
      hang_diem_cau_hinh: {
        Row: {
          cap_nhat_boi: string | null
          cap_nhat_luc: string
          hang: string
          tien_doi_moi_diem: number
          tien_moi_diem: number
        }
        Insert: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string
          hang: string
          tien_doi_moi_diem: number
          tien_moi_diem: number
        }
        Update: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string
          hang?: string
          tien_doi_moi_diem?: number
          tien_moi_diem?: number
        }
        Relationships: [
          {
            foreignKeyName: "hang_diem_cau_hinh_cap_nhat_boi_fkey"
            columns: ["cap_nhat_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hang_diem_cau_hinh_hang_fkey"
            columns: ["hang"]
            isOneToOne: true
            referencedRelation: "hang_khach"
            referencedColumns: ["ten"]
          },
        ]
      }
      hang_khach: {
        Row: {
          ten: string
          thu_tu: number
          tu_so_tien: number
        }
        Insert: {
          ten: string
          thu_tu: number
          tu_so_tien: number
        }
        Update: {
          ten?: string
          thu_tu?: number
          tu_so_tien?: number
        }
        Relationships: []
      }
      hd_lao_dong: {
        Row: {
          den_ngay: string | null
          ghi_chu: string | null
          giai_doan: string
          id: string
          link_ban_dien_tu: string | null
          nguoi_id: string
          nhan_vien_id: string
          nhap_dot: string | null
          so_hd: string | null
          tao_luc: string
          tu_ngay: string
        }
        Insert: {
          den_ngay?: string | null
          ghi_chu?: string | null
          giai_doan: string
          id?: string
          link_ban_dien_tu?: string | null
          nguoi_id: string
          nhan_vien_id: string
          nhap_dot?: string | null
          so_hd?: string | null
          tao_luc?: string
          tu_ngay: string
        }
        Update: {
          den_ngay?: string | null
          ghi_chu?: string | null
          giai_doan?: string
          id?: string
          link_ban_dien_tu?: string | null
          nguoi_id?: string
          nhan_vien_id?: string
          nhap_dot?: string | null
          so_hd?: string | null
          tao_luc?: string
          tu_ngay?: string
        }
        Relationships: [
          {
            foreignKeyName: "hd_lao_dong_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hd_lao_dong_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hd_lao_dong_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hoa_don: {
        Row: {
          lead_id: string | null
          chien_dich_id: string | null
          chi_nhanh_id: string
          chot_luc: string | null
          con_no: number
          da_thu: number
          ghi_chu: string | null
          giam_diem: number
          giam_gia_don: number
          giam_voucher: number
          gio_ra: string | null
          gio_vao: string | null
          huy_luc: string | null
          id: string
          khach_dua: number | null
          khach_id: string | null
          khach_moi: boolean | null
          ke_toan_xac_nhan_luc: string | null
          ke_toan_xac_nhan_nguoi_id: string | null
          la_lich_su: boolean
          la_so_du_dau: boolean
          lich_hen_id: string | null
          ly_do_huy: string | null
          ma: string
          mo_lai_luc: string | null
          ngay_hd: string
          nguoi_gioi_thieu_id: string | null
          nguoi_lap_id: string
          nhap_dot: string | null
          no_da_xoa: number
          phu_phi: number
          sh_id: number | null
          sh_ma: string | null
          sh_trang_thai: string | null
          so_khach: number
          tao_luc: string
          thu_ngan_sh_id: number | null
          thu_ngan_ten: string | null
          tien_tru_the: number
          tip: number
          tong_hang: number
          tong_phai_thu: number
          trang_thai: string
          vat_hd_ky_hieu: string | null
          vat_hd_luc: string | null
          vat_hd_mau_so: string | null
          vat_hd_ngay: string | null
          vat_hd_nguoi_id: string | null
          vat_hd_so: string | null
          vat_hd_tra_cuu: string | null
          vat_pct: number
          vat_tien: number
        }
        Insert: {
          lead_id?: string | null
          chien_dich_id?: string | null
          chi_nhanh_id: string
          chot_luc?: string | null
          con_no?: number
          da_thu?: number
          ghi_chu?: string | null
          giam_diem?: number
          giam_gia_don?: number
          giam_voucher?: number
          gio_ra?: string | null
          gio_vao?: string | null
          huy_luc?: string | null
          id?: string
          khach_dua?: number | null
          khach_id?: string | null
          khach_moi?: boolean | null
          ke_toan_xac_nhan_luc?: string | null
          ke_toan_xac_nhan_nguoi_id?: string | null
          la_lich_su?: boolean
          la_so_du_dau?: boolean
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ma: string
          ngay_hd?: string
          nguoi_gioi_thieu_id?: string | null
          nguoi_lap_id: string
          nhap_dot?: string | null
          no_da_xoa?: number
          phu_phi?: number
          sh_id?: number | null
          sh_ma?: string | null
          sh_trang_thai?: string | null
          so_khach?: number
          tao_luc?: string
          thu_ngan_sh_id?: number | null
          thu_ngan_ten?: string | null
          tien_tru_the?: number
          tip?: number
          tong_hang?: number
          tong_phai_thu?: number
          trang_thai?: string
          vat_hd_ky_hieu?: string | null
          vat_hd_luc?: string | null
          vat_hd_mau_so?: string | null
          vat_hd_ngay?: string | null
          vat_hd_nguoi_id?: string | null
          vat_hd_so?: string | null
          vat_hd_tra_cuu?: string | null
          vat_pct?: number
          vat_tien?: number
        }
        Update: {
          lead_id?: string | null
          chien_dich_id?: string | null
          chi_nhanh_id?: string
          chot_luc?: string | null
          con_no?: number
          da_thu?: number
          ghi_chu?: string | null
          giam_diem?: number
          giam_gia_don?: number
          giam_voucher?: number
          gio_ra?: string | null
          gio_vao?: string | null
          huy_luc?: string | null
          id?: string
          khach_dua?: number | null
          khach_id?: string | null
          khach_moi?: boolean | null
          ke_toan_xac_nhan_luc?: string | null
          ke_toan_xac_nhan_nguoi_id?: string | null
          la_lich_su?: boolean
          la_so_du_dau?: boolean
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ma?: string
          mo_lai_luc?: string | null
          ngay_hd?: string
          nguoi_gioi_thieu_id?: string | null
          nguoi_lap_id?: string
          nhap_dot?: string | null
          no_da_xoa?: number
          phu_phi?: number
          sh_id?: number | null
          sh_ma?: string | null
          sh_trang_thai?: string | null
          so_khach?: number
          tao_luc?: string
          thu_ngan_sh_id?: number | null
          thu_ngan_ten?: string | null
          tien_tru_the?: number
          tip?: number
          tong_hang?: number
          tong_phai_thu?: number
          trang_thai?: string
          vat_hd_ky_hieu?: string | null
          vat_hd_luc?: string | null
          vat_hd_mau_so?: string | null
          vat_hd_ngay?: string | null
          vat_hd_nguoi_id?: string | null
          vat_hd_so?: string | null
          vat_hd_tra_cuu?: string | null
          vat_pct?: number
          vat_tien?: number
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_lich_hen_id_fkey"
            columns: ["lich_hen_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_nguoi_gioi_thieu_id_fkey"
            columns: ["nguoi_gioi_thieu_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_nguoi_gioi_thieu_id_fkey"
            columns: ["nguoi_gioi_thieu_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_nguoi_lap_id_fkey"
            columns: ["nguoi_lap_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "hoa_don_vat_hd_nguoi_id_fkey"
            columns: ["vat_hd_nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      hoa_don_dau_vao: {
        Row: {
          cap_nhat_luc: string
          chi_nhanh_id: string | null
          link_tra_cuu: string | null
          ma_tra_cuu: string | null
          tep_duong_dan: string | null
          tep_ten: string | null
          thue_suat: string | null
          doi_chieu_boi: string | null
          doi_chieu_luc: string | null
          don_mua_id: string | null
          ghi_chu: string | null
          han_nhan: string | null
          id: string
          ky_hieu: string | null
          link_file: string | null
          ma: string
          muc_dich: string | null
          ncc_id: string
          ngay_hd: string | null
          nguoi_id: string
          so_hd: string | null
          tao_luc: string
          thue_gtgt: number
          tien_hang: number
          tong_tien: number | null
          trang_thai: string
        }
        Insert: {
          cap_nhat_luc?: string
          chi_nhanh_id?: string | null
          link_tra_cuu?: string | null
          ma_tra_cuu?: string | null
          tep_duong_dan?: string | null
          tep_ten?: string | null
          thue_suat?: string | null
          doi_chieu_boi?: string | null
          doi_chieu_luc?: string | null
          don_mua_id?: string | null
          ghi_chu?: string | null
          han_nhan?: string | null
          id?: string
          ky_hieu?: string | null
          link_file?: string | null
          ma: string
          muc_dich?: string | null
          ncc_id: string
          ngay_hd?: string | null
          nguoi_id: string
          so_hd?: string | null
          tao_luc?: string
          thue_gtgt?: number
          tien_hang: number
          tong_tien?: number | null
          trang_thai?: string
        }
        Update: {
          cap_nhat_luc?: string
          chi_nhanh_id?: string | null
          link_tra_cuu?: string | null
          ma_tra_cuu?: string | null
          tep_duong_dan?: string | null
          tep_ten?: string | null
          thue_suat?: string | null
          doi_chieu_boi?: string | null
          doi_chieu_luc?: string | null
          don_mua_id?: string | null
          ghi_chu?: string | null
          han_nhan?: string | null
          id?: string
          ky_hieu?: string | null
          link_file?: string | null
          ma?: string
          mo_lai_luc?: string | null
          muc_dich?: string | null
          ncc_id?: string
          ngay_hd?: string | null
          nguoi_id?: string
          so_hd?: string | null
          tao_luc?: string
          thue_gtgt?: number
          tien_hang?: number
          tong_tien?: number | null
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_dau_vao_doi_chieu_boi_fkey"
            columns: ["doi_chieu_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_dau_vao_don_mua_id_fkey"
            columns: ["don_mua_id"]
            isOneToOne: false
            referencedRelation: "don_mua"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_dau_vao_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "nha_cung_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_dau_vao_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "v_cong_no_ncc"
            referencedColumns: ["ncc_id"]
          },
          {
            foreignKeyName: "hoa_don_dau_vao_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      hoa_don_dieu_chinh_no: {
        Row: {
          dao_cua_id: number | null
          hoa_don_id: string
          id: number
          loai: string
          ly_do: string
          ngay: string
          nguoi_id: string
          so_tien: number
          tao_luc: string
        }
        Insert: {
          dao_cua_id?: number | null
          hoa_don_id: string
          id?: never
          loai: string
          ly_do: string
          ngay?: string
          nguoi_id: string
          so_tien: number
          tao_luc?: string
        }
        Update: {
          dao_cua_id?: number | null
          hoa_don_id?: string
          id?: never
          loai?: string
          ly_do?: string
          ngay?: string
          nguoi_id?: string
          so_tien?: number
          tao_luc?: string
        }
        Relationships: []
      }
      hoa_don_dong: {
        Row: {
          dich_vu_id: string | null
          don_gia: number
          ghi_chu: string | null
          giam_gia: number
          goi_id: string | null
          gt_doi_tac_id: string | null
          gt_gia_tri: number | null
          gt_kieu: string | null
          han_dung: string | null
          hoa_don_id: string
          id: string
          la_lich_su: boolean
          loai: string
          loai_goc: string | null
          nhap_dot: string | null
          no_dong: number | null
          san_pham_id: string | null
          sh_id: number | null
          so_luong: number
          tao_luc: string
          ten: string
          thanh_tien: number | null
          the_khach_sh_id: number | null
        }
        Insert: {
          dich_vu_id?: string | null
          don_gia: number
          ghi_chu?: string | null
          giam_gia?: number
          goi_id?: string | null
          gt_doi_tac_id?: string | null
          gt_gia_tri?: number | null
          gt_kieu?: string | null
          han_dung?: string | null
          hoa_don_id: string
          id?: string
          la_lich_su?: boolean
          loai: string
          loai_goc?: string | null
          nhap_dot?: string | null
          no_dong?: number | null
          san_pham_id?: string | null
          sh_id?: number | null
          so_luong?: number
          tao_luc?: string
          ten: string
          thanh_tien?: number | null
          the_khach_sh_id?: number | null
        }
        Update: {
          dich_vu_id?: string | null
          don_gia?: number
          ghi_chu?: string | null
          giam_gia?: number
          goi_id?: string | null
          gt_doi_tac_id?: string | null
          gt_gia_tri?: number | null
          gt_kieu?: string | null
          han_dung?: string | null
          hoa_don_id?: string
          id?: string
          la_lich_su?: boolean
          loai?: string
          loai_goc?: string | null
          nhap_dot?: string | null
          no_dong?: number | null
          san_pham_id?: string | null
          sh_id?: number | null
          so_luong?: number
          tao_luc?: string
          ten?: string
          thanh_tien?: number | null
          the_khach_sh_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_dong_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_dong_goi_id_fkey"
            columns: ["goi_id"]
            isOneToOne: false
            referencedRelation: "goi_the"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_dong_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_dong_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "hoa_don_dong_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "hoa_don_dong_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "hoa_don_dong_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      hoa_don_dong_nguoi_lam_sh: {
        Row: {
          dong_id: string
          dong_sh_id: number
          la_lich_su: boolean
          nguoi_lam: string | null
          nguoi_lam_sh_ids: number[]
          nhap_dot: string | null
          tao_luc: string
          the_sh_id: number
          tu_van: string | null
        }
        Insert: {
          dong_id: string
          dong_sh_id: number
          la_lich_su?: boolean
          nguoi_lam?: string | null
          nguoi_lam_sh_ids?: number[]
          nhap_dot?: string | null
          tao_luc?: string
          the_sh_id: number
          tu_van?: string | null
        }
        Update: {
          dong_id?: string
          dong_sh_id?: number
          la_lich_su?: boolean
          nguoi_lam?: string | null
          nguoi_lam_sh_ids?: number[]
          nhap_dot?: string | null
          tao_luc?: string
          the_sh_id?: number
          tu_van?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_dong_nguoi_lam_sh_dong_id_fkey"
            columns: ["dong_id"]
            isOneToOne: false
            referencedRelation: "hoa_don_dong"
            referencedColumns: ["id"]
          },
        ]
      }
      hoa_hong_cai_dat: {
        Row: {
          chi_nhanh_id: string
          chia_deu_dich_vu: boolean
          chia_deu_ban: boolean
          chia_deu_tu_van: boolean
          so_nv_tieu_chuan: number
          tinh_sau_giam_gia: boolean
          ap_giam_gia_tong_don: boolean
          he_so_gio: Json
          he_so_sao: Json
          sua_luc: string
          sua_boi: string | null
        }
        Insert: {
          chi_nhanh_id: string
          chia_deu_dich_vu?: boolean
          chia_deu_ban?: boolean
          chia_deu_tu_van?: boolean
          so_nv_tieu_chuan?: number
          tinh_sau_giam_gia?: boolean
          ap_giam_gia_tong_don?: boolean
          he_so_gio?: Json
          he_so_sao?: Json
          sua_luc?: string
          sua_boi?: string | null
        }
        Update: {
          chi_nhanh_id?: string
          chia_deu_dich_vu?: boolean
          chia_deu_ban?: boolean
          chia_deu_tu_van?: boolean
          so_nv_tieu_chuan?: number
          tinh_sau_giam_gia?: boolean
          ap_giam_gia_tong_don?: boolean
          he_so_gio?: Json
          he_so_sao?: Json
          sua_luc?: string
          sua_boi?: string | null
        }
        Relationships: []
      }
      hoa_hong_ti_le: {
        Row: {
          id: string
          loai: string
          muc_id: string | null
          nhan_vien_id: string | null
          nhom_chuc_danh: string | null
          so_tien: number | null
          ti_le: number
          vai: string
        }
        Insert: {
          id?: string
          loai: string
          muc_id?: string | null
          nhan_vien_id?: string | null
          nhom_chuc_danh?: string | null
          so_tien?: number | null
          ti_le: number
          vai: string
        }
        Update: {
          id?: string
          loai?: string
          muc_id?: string | null
          nhan_vien_id?: string | null
          nhom_chuc_danh?: string | null
          so_tien?: number | null
          ti_le?: number
          vai?: string
        }
        Relationships: [
          {
            foreignKeyName: "hoa_hong_ti_le_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_bsc: {
        Row: {
          hieu_qua: number | null
          id: string
          nam: number
          nhan_vien_id: string
          nhap_dot: string | null
          thang: number
        }
        Insert: {
          hieu_qua?: number | null
          id?: string
          nam: number
          nhan_vien_id: string
          nhap_dot?: string | null
          thang: number
        }
        Update: {
          hieu_qua?: number | null
          id?: string
          nam?: number
          nhan_vien_id?: string
          nhap_dot?: string | null
          thang?: number
        }
        Relationships: [
          {
            foreignKeyName: "hr_bsc_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_bsc_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_cong_lark: {
        Row: {
          bu_ra: string | null
          bu_vao: string | null
          ca_ten: string | null
          gio_ca_ra: string | null
          gio_ca_vao: string | null
          id: string
          kq_ra: string | null
          kq_vao: string | null
          ma_ket_qua: string
          ngay: string
          ngoai_ra: boolean | null
          ngoai_vao: boolean | null
          nguon: string
          nhan_vien_id: string
          nhap_dot: string | null
          nhom_cham_cong: string | null
          noi_ra: string | null
          noi_vao: string | null
          ra: string | null
          ra_2: string | null
          tre_ve_som_cong: number | null
          vao: string | null
          vao_2: string | null
        }
        Insert: {
          bu_ra?: string | null
          bu_vao?: string | null
          ca_ten?: string | null
          gio_ca_ra?: string | null
          gio_ca_vao?: string | null
          id?: string
          kq_ra?: string | null
          kq_vao?: string | null
          ma_ket_qua: string
          ngay: string
          ngoai_ra?: boolean | null
          ngoai_vao?: boolean | null
          nguon: string
          nhan_vien_id: string
          nhap_dot?: string | null
          nhom_cham_cong?: string | null
          noi_ra?: string | null
          noi_vao?: string | null
          ra?: string | null
          ra_2?: string | null
          tre_ve_som_cong?: number | null
          vao?: string | null
          vao_2?: string | null
        }
        Update: {
          bu_ra?: string | null
          bu_vao?: string | null
          ca_ten?: string | null
          gio_ca_ra?: string | null
          gio_ca_vao?: string | null
          id?: string
          kq_ra?: string | null
          kq_vao?: string | null
          ma_ket_qua?: string
          ngay?: string
          ngoai_ra?: boolean | null
          ngoai_vao?: boolean | null
          nguon?: string
          nhan_vien_id?: string
          nhap_dot?: string | null
          nhom_cham_cong?: string | null
          noi_ra?: string | null
          noi_vao?: string | null
          ra?: string | null
          ra_2?: string | null
          tre_ve_som_cong?: number | null
          vao?: string | null
          vao_2?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_cong_lark_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_cong_lark_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_don_vi_lark: {
        Row: {
          hoat_dong: boolean
          id: string
          ma_cha: string | null
          ma_lark: string
          nhap_dot: string | null
          ten: string
          thu_tu: number | null
          truong_don_vi_id: string | null
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          ma_cha?: string | null
          ma_lark: string
          nhap_dot?: string | null
          ten: string
          thu_tu?: number | null
          truong_don_vi_id?: string | null
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          ma_cha?: string | null
          ma_lark?: string
          nhap_dot?: string | null
          ten?: string
          thu_tu?: number | null
          truong_don_vi_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_don_vi_lark_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "hr_don_vi_lark_truong_don_vi_id_fkey"
            columns: ["truong_don_vi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_ghi_nhan_kd: {
        Row: {
          doanh_so_dich_vu: number | null
          doanh_so_my_pham: number | null
          don_vi: string | null
          ghi_chu: string | null
          hh_ban_lanh_dao: number | null
          hh_dich_vu: number | null
          hh_gdcn: number | null
          hh_my_pham: number | null
          id: string
          ma_tham_chieu: string | null
          nam: number | null
          ngay: string | null
          nhan_vien_id: string | null
          nhap_dot: string | null
          phi_tri_lieu: number | null
          phong_ban: string | null
          thang: number | null
          thuong: number | null
          thuong_ds_truong_bp: number | null
          thuong_vuot_chi_nhanh: number | null
          thuong_vuot_dat_ca_nhan: number | null
          tong_cong: number | null
          tong_hh_ca_nhan: number | null
          tong_hh_thuc_nhan: number | null
          tro_cap_truc_dem: number | null
        }
        Insert: {
          doanh_so_dich_vu?: number | null
          doanh_so_my_pham?: number | null
          don_vi?: string | null
          ghi_chu?: string | null
          hh_ban_lanh_dao?: number | null
          hh_dich_vu?: number | null
          hh_gdcn?: number | null
          hh_my_pham?: number | null
          id?: string
          ma_tham_chieu?: string | null
          nam?: number | null
          ngay?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          phi_tri_lieu?: number | null
          phong_ban?: string | null
          thang?: number | null
          thuong?: number | null
          thuong_ds_truong_bp?: number | null
          thuong_vuot_chi_nhanh?: number | null
          thuong_vuot_dat_ca_nhan?: number | null
          tong_cong?: number | null
          tong_hh_ca_nhan?: number | null
          tong_hh_thuc_nhan?: number | null
          tro_cap_truc_dem?: number | null
        }
        Update: {
          doanh_so_dich_vu?: number | null
          doanh_so_my_pham?: number | null
          don_vi?: string | null
          ghi_chu?: string | null
          hh_ban_lanh_dao?: number | null
          hh_dich_vu?: number | null
          hh_gdcn?: number | null
          hh_my_pham?: number | null
          id?: string
          ma_tham_chieu?: string | null
          nam?: number | null
          ngay?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          phi_tri_lieu?: number | null
          phong_ban?: string | null
          thang?: number | null
          thuong?: number | null
          thuong_ds_truong_bp?: number | null
          thuong_vuot_chi_nhanh?: number | null
          thuong_vuot_dat_ca_nhan?: number | null
          tong_cong?: number | null
          tong_hh_ca_nhan?: number | null
          tong_hh_thuc_nhan?: number | null
          tro_cap_truc_dem?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_ghi_nhan_kd_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_ghi_nhan_kd_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_khao_sat_nghi_viec: {
        Row: {
          chi_nhanh: string | null
          chuc_vu: string | null
          danh_gia_quan_ly: number | null
          id: string
          lo_trinh_phat_trien: number | null
          ly_do_chinh: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          phong_ban: string | null
          y_dinh_nghi: string | null
          y_kien: string | null
          yeu_to_giu_chan: string | null
        }
        Insert: {
          chi_nhanh?: string | null
          chuc_vu?: string | null
          danh_gia_quan_ly?: number | null
          id?: string
          lo_trinh_phat_trien?: number | null
          ly_do_chinh?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          phong_ban?: string | null
          y_dinh_nghi?: string | null
          y_kien?: string | null
          yeu_to_giu_chan?: string | null
        }
        Update: {
          chi_nhanh?: string | null
          chuc_vu?: string | null
          danh_gia_quan_ly?: number | null
          id?: string
          lo_trinh_phat_trien?: number | null
          ly_do_chinh?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          phong_ban?: string | null
          y_dinh_nghi?: string | null
          y_kien?: string | null
          yeu_to_giu_chan?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_khao_sat_nghi_viec_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_khao_sat_nghi_viec_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_luong_ctv: {
        Row: {
          chu_tai_khoan: string | null
          don_gia: number | null
          email: string | null
          ho_ten: string | null
          id: string
          ma_nv: string | null
          nam: number | null
          ngan_hang: string | null
          ngay: string | null
          ngay_cong: number | null
          nhan_vien_id: string | null
          nhap_dot: string | null
          so_tai_khoan: string | null
          thang: number | null
          thuc_nhan: number | null
          thue_tncn: number | null
          thuong_khac: number | null
          tong_thu_nhap: number | null
        }
        Insert: {
          chu_tai_khoan?: string | null
          don_gia?: number | null
          email?: string | null
          ho_ten?: string | null
          id?: string
          ma_nv?: string | null
          nam?: number | null
          ngan_hang?: string | null
          ngay?: string | null
          ngay_cong?: number | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          so_tai_khoan?: string | null
          thang?: number | null
          thuc_nhan?: number | null
          thue_tncn?: number | null
          thuong_khac?: number | null
          tong_thu_nhap?: number | null
        }
        Update: {
          chu_tai_khoan?: string | null
          don_gia?: number | null
          email?: string | null
          ho_ten?: string | null
          id?: string
          ma_nv?: string | null
          nam?: number | null
          ngan_hang?: string | null
          ngay?: string | null
          ngay_cong?: number | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          so_tai_khoan?: string | null
          thang?: number | null
          thuc_nhan?: number | null
          thue_tncn?: number | null
          thuong_khac?: number | null
          tong_thu_nhap?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_luong_ctv_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_luong_ctv_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_luong_lark: {
        Row: {
          an_ca: number | null
          bhxh_cty: number | null
          bhxh_nld: number | null
          cong_chuan: number | null
          cong_khac: number | null
          don_vi: string | null
          dong_phuc: number | null
          gross: number | null
          id: string
          khung_lam_viec: string | null
          luong_co_ban: number | null
          luong_ot: number | null
          nam: number
          nguon: string
          nha_o: number | null
          nhan_vien_id: string
          nhap_dot: string | null
          phong_ban: string | null
          quy_nhan_vien: number | null
          thang: number
          thanh_toan_l1: number | null
          thu_nhap_chiu_thue: number | null
          thu_nhap_chuc_danh: number | null
          thu_nhap_tinh_thue: number | null
          thuc_tra: number | null
          thue_tncn: number | null
          thuong_hieu_suat: number | null
          thuong_hoa_hong_dv: number | null
          tinh_trang: string | null
          tong_cong: number | null
          tong_giam_tru: number | null
          tong_khau_tru: number | null
          tru_khac_tam_ung: number | null
        }
        Insert: {
          an_ca?: number | null
          bhxh_cty?: number | null
          bhxh_nld?: number | null
          cong_chuan?: number | null
          cong_khac?: number | null
          don_vi?: string | null
          dong_phuc?: number | null
          gross?: number | null
          id?: string
          khung_lam_viec?: string | null
          luong_co_ban?: number | null
          luong_ot?: number | null
          nam: number
          nguon: string
          nha_o?: number | null
          nhan_vien_id: string
          nhap_dot?: string | null
          phong_ban?: string | null
          quy_nhan_vien?: number | null
          thang: number
          thanh_toan_l1?: number | null
          thu_nhap_chiu_thue?: number | null
          thu_nhap_chuc_danh?: number | null
          thu_nhap_tinh_thue?: number | null
          thuc_tra?: number | null
          thue_tncn?: number | null
          thuong_hieu_suat?: number | null
          thuong_hoa_hong_dv?: number | null
          tinh_trang?: string | null
          tong_cong?: number | null
          tong_giam_tru?: number | null
          tong_khau_tru?: number | null
          tru_khac_tam_ung?: number | null
        }
        Update: {
          an_ca?: number | null
          bhxh_cty?: number | null
          bhxh_nld?: number | null
          cong_chuan?: number | null
          cong_khac?: number | null
          don_vi?: string | null
          dong_phuc?: number | null
          gross?: number | null
          id?: string
          khung_lam_viec?: string | null
          luong_co_ban?: number | null
          luong_ot?: number | null
          nam?: number
          nguon?: string
          nha_o?: number | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          phong_ban?: string | null
          quy_nhan_vien?: number | null
          thang?: number
          thanh_toan_l1?: number | null
          thu_nhap_chiu_thue?: number | null
          thu_nhap_chuc_danh?: number | null
          thu_nhap_tinh_thue?: number | null
          thuc_tra?: number | null
          thue_tncn?: number | null
          thuong_hieu_suat?: number | null
          thuong_hoa_hong_dv?: number | null
          tinh_trang?: string | null
          tong_cong?: number | null
          tong_giam_tru?: number | null
          tong_khau_tru?: number | null
          tru_khac_tam_ung?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_luong_lark_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_luong_lark_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_nghi_le: {
        Row: {
          id: string
          ngay: string
          nhan_vien_id: string
          nhap_dot: string | null
        }
        Insert: {
          id?: string
          ngay: string
          nhan_vien_id: string
          nhap_dot?: string | null
        }
        Update: {
          id?: string
          ngay?: string
          nhan_vien_id?: string
          nhap_dot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_nghi_le_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_nghi_le_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_nghi_thang: {
        Row: {
          duyet: boolean
          id: string
          khong_duyet: boolean
          ngay: string
          nhan_vien_id: string
          nhap_dot: string | null
        }
        Insert: {
          duyet?: boolean
          id?: string
          khong_duyet?: boolean
          ngay: string
          nhan_vien_id: string
          nhap_dot?: string | null
        }
        Update: {
          duyet?: boolean
          id?: string
          khong_duyet?: boolean
          ngay?: string
          nhan_vien_id?: string
          nhap_dot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_nghi_thang_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_nghi_thang_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_tai_san: {
        Row: {
          don_vi_tinh: string | null
          ghi_chu: string | null
          hang_model: string | null
          id: string
          loai: string | null
          ngay_cap: string | null
          ngay_thu_hoi: string | null
          nhan_vien_id: string | null
          nhap_dot: string | null
          so_luong: number | null
          ten_tai_san: string
          tinh_trang: string | null
        }
        Insert: {
          don_vi_tinh?: string | null
          ghi_chu?: string | null
          hang_model?: string | null
          id?: string
          loai?: string | null
          ngay_cap?: string | null
          ngay_thu_hoi?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          so_luong?: number | null
          ten_tai_san: string
          tinh_trang?: string | null
        }
        Update: {
          don_vi_tinh?: string | null
          ghi_chu?: string | null
          hang_model?: string | null
          id?: string
          loai?: string | null
          ngay_cap?: string | null
          ngay_thu_hoi?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          so_luong?: number | null
          ten_tai_san?: string
          tinh_trang?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_tai_san_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_tai_san_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_thue_lan1: {
        Row: {
          id: string
          ngay: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          so_tien: number | null
        }
        Insert: {
          id?: string
          ngay?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          so_tien?: number | null
        }
        Update: {
          id?: string
          ngay?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          so_tien?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_thue_lan1_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_thue_lan1_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      hr_thuong_phat: {
        Row: {
          ghi_chu: string | null
          id: string
          khoan_chi: number | null
          khoan_thu: number | null
          ma_goc: string | null
          nam: number | null
          ngay_lap: string | null
          nhan_vien_id: string | null
          nhap_dot: string | null
          noi_dung: string | null
          thang: number | null
          trang_thai: string | null
        }
        Insert: {
          ghi_chu?: string | null
          id?: string
          khoan_chi?: number | null
          khoan_thu?: number | null
          ma_goc?: string | null
          nam?: number | null
          ngay_lap?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          noi_dung?: string | null
          thang?: number | null
          trang_thai?: string | null
        }
        Update: {
          ghi_chu?: string | null
          id?: string
          khoan_chi?: number | null
          khoan_thu?: number | null
          ma_goc?: string | null
          nam?: number | null
          ngay_lap?: string | null
          nhan_vien_id?: string | null
          nhap_dot?: string | null
          noi_dung?: string | null
          thang?: number | null
          trang_thai?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_thuong_phat_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_thuong_phat_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      kd_bieu_mau: {
        Row: {
          cum: string | null
          ma: string
          muc_dich: string | null
          nguoi_dung: string | null
          ten: string
          thu_tu: number
          truong: string | null
        }
        Insert: {
          cum?: string | null
          ma: string
          muc_dich?: string | null
          nguoi_dung?: string | null
          ten: string
          thu_tu: number
          truong?: string | null
        }
        Update: {
          cum?: string | null
          ma?: string
          muc_dich?: string | null
          nguoi_dung?: string | null
          ten?: string
          thu_tu?: number
          truong?: string | null
        }
        Relationships: []
      }
      kd_checklist: {
        Row: {
          cong_cu: string | null
          lam_gi: string | null
          ma: string
          nhom: string
          ten_nhom: string
          thao_tac: string
          thu_tu: number
          tieu_chuan: string | null
        }
        Insert: {
          cong_cu?: string | null
          lam_gi?: string | null
          ma: string
          nhom: string
          ten_nhom: string
          thao_tac: string
          thu_tu: number
          tieu_chuan?: string | null
        }
        Update: {
          cong_cu?: string | null
          lam_gi?: string | null
          ma?: string
          nhom?: string
          ten_nhom?: string
          thao_tac?: string
          thu_tu?: number
          tieu_chuan?: string | null
        }
        Relationships: []
      }
      kd_cum: {
        Row: {
          muc_tieu: string | null
          so: number
          ten: string
        }
        Insert: {
          muc_tieu?: string | null
          so: number
          ten: string
        }
        Update: {
          muc_tieu?: string | null
          so?: number
          ten?: string
        }
        Relationships: []
      }
      kd_dau_viec: {
        Row: {
          cap_nhat_boi: string | null
          cap_nhat_luc: string | null
          chu_tri: string | null
          dod: string | null
          ghi_chu: string | null
          giai_doan: number
          han: string | null
          hang_muc_ma: string
          ma: string
          mo_ta: string
          nguoi_phu_trach_id: string | null
          phoi_hop: string | null
          san_pham: string | null
          thu_tu: number
          trang_thai: string
        }
        Insert: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string | null
          chu_tri?: string | null
          dod?: string | null
          ghi_chu?: string | null
          giai_doan: number
          han?: string | null
          hang_muc_ma: string
          ma: string
          mo_ta: string
          nguoi_phu_trach_id?: string | null
          phoi_hop?: string | null
          san_pham?: string | null
          thu_tu: number
          trang_thai?: string
        }
        Update: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string | null
          chu_tri?: string | null
          dod?: string | null
          ghi_chu?: string | null
          giai_doan?: number
          han?: string | null
          hang_muc_ma?: string
          ma?: string
          mo_ta?: string
          nguoi_phu_trach_id?: string | null
          phoi_hop?: string | null
          san_pham?: string | null
          thu_tu?: number
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "kd_dau_viec_cap_nhat_boi_fkey"
            columns: ["cap_nhat_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kd_dau_viec_hang_muc_ma_fkey"
            columns: ["hang_muc_ma"]
            isOneToOne: false
            referencedRelation: "kd_hang_muc"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "kd_dau_viec_nguoi_phu_trach_id_fkey"
            columns: ["nguoi_phu_trach_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      kd_hang_muc: {
        Row: {
          cum_so: number
          ma: string
          muc_tieu: string | null
          ten: string
          thu_tu: number
        }
        Insert: {
          cum_so: number
          ma: string
          muc_tieu?: string | null
          ten: string
          thu_tu: number
        }
        Update: {
          cum_so?: number
          ma?: string
          muc_tieu?: string | null
          ten?: string
          thu_tu?: number
        }
        Relationships: [
          {
            foreignKeyName: "kd_hang_muc_cum_so_fkey"
            columns: ["cum_so"]
            isOneToOne: false
            referencedRelation: "kd_cum"
            referencedColumns: ["so"]
          },
        ]
      }
      kd_kich_ban: {
        Row: {
          loi_thoai: string | null
          luu_y: string | null
          ma: string
          muc_tieu: string | null
          thu_tu: number
          tinh_huong: string
        }
        Insert: {
          loi_thoai?: string | null
          luu_y?: string | null
          ma: string
          muc_tieu?: string | null
          thu_tu: number
          tinh_huong: string
        }
        Update: {
          loi_thoai?: string | null
          luu_y?: string | null
          ma?: string
          muc_tieu?: string | null
          thu_tu?: number
          tinh_huong?: string
        }
        Relationships: []
      }
      kd_kpi: {
        Row: {
          chi_tieu: string | null
          chu_tri: string | null
          cong_thuc: string | null
          id: string
          nguon: string | null
          nhom: string
          tan_suat: string | null
          ten: string
          thu_tu: number
        }
        Insert: {
          chi_tieu?: string | null
          chu_tri?: string | null
          cong_thuc?: string | null
          id?: string
          nguon?: string | null
          nhom: string
          tan_suat?: string | null
          ten: string
          thu_tu: number
        }
        Update: {
          chi_tieu?: string | null
          chu_tri?: string | null
          cong_thuc?: string | null
          id?: string
          nguon?: string | null
          nhom?: string
          tan_suat?: string | null
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      kd_nhip: {
        Row: {
          chu_ky: string
          chu_tri: string | null
          dau_ra: string | null
          hoat_dong: string
          id: string
          nhom: string
          noi_dung: string | null
          thu_tu: number
        }
        Insert: {
          chu_ky: string
          chu_tri?: string | null
          dau_ra?: string | null
          hoat_dong: string
          id?: string
          nhom: string
          noi_dung?: string | null
          thu_tu: number
        }
        Update: {
          chu_ky?: string
          chu_tri?: string | null
          dau_ra?: string | null
          hoat_dong?: string
          id?: string
          nhom?: string
          noi_dung?: string | null
          thu_tu?: number
        }
        Relationships: []
      }
      kd_qt_buoc: {
        Row: {
          bieu_mau: string | null
          buoc: string
          dau_ra: string | null
          hanh_dong: string
          nguoi: string | null
          qt_ma: string
          thu_tu: number
          tieu_chuan: string | null
        }
        Insert: {
          bieu_mau?: string | null
          buoc: string
          dau_ra?: string | null
          hanh_dong: string
          nguoi?: string | null
          qt_ma: string
          thu_tu: number
          tieu_chuan?: string | null
        }
        Update: {
          bieu_mau?: string | null
          buoc?: string
          dau_ra?: string | null
          hanh_dong?: string
          nguoi?: string | null
          qt_ma?: string
          thu_tu?: number
          tieu_chuan?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kd_qt_buoc_qt_ma_fkey"
            columns: ["qt_ma"]
            isOneToOne: false
            referencedRelation: "kd_quy_trinh"
            referencedColumns: ["ma"]
          },
        ]
      }
      kd_quy_trinh: {
        Row: {
          bieu_mau: string | null
          bieu_mau_chinh: string | null
          chu_tri: string | null
          cum: string | null
          dau_ra: string | null
          dau_vao: string | null
          kpi: string | null
          ma: string
          muc_dich: string | null
          nguoi_lien_quan: string | null
          pham_vi: string | null
          ten: string
          tham_chieu: string | null
          thu_tu: number
        }
        Insert: {
          bieu_mau?: string | null
          bieu_mau_chinh?: string | null
          chu_tri?: string | null
          cum?: string | null
          dau_ra?: string | null
          dau_vao?: string | null
          kpi?: string | null
          ma: string
          muc_dich?: string | null
          nguoi_lien_quan?: string | null
          pham_vi?: string | null
          ten: string
          tham_chieu?: string | null
          thu_tu: number
        }
        Update: {
          bieu_mau?: string | null
          bieu_mau_chinh?: string | null
          chu_tri?: string | null
          cum?: string | null
          dau_ra?: string | null
          dau_vao?: string | null
          kpi?: string | null
          ma?: string
          muc_dich?: string | null
          nguoi_lien_quan?: string | null
          pham_vi?: string | null
          ten?: string
          tham_chieu?: string | null
          thu_tu?: number
        }
        Relationships: []
      }
      kd_rui_ro: {
        Row: {
          bien_phap: string | null
          ma: string
          mo_ta: string | null
          muc: string | null
          nhom: string | null
          ten: string
          thu_tu: number
          trach_nhiem: string | null
        }
        Insert: {
          bien_phap?: string | null
          ma: string
          mo_ta?: string | null
          muc?: string | null
          nhom?: string | null
          ten: string
          thu_tu: number
          trach_nhiem?: string | null
        }
        Update: {
          bien_phap?: string | null
          ma?: string
          mo_ta?: string | null
          muc?: string | null
          nhom?: string | null
          ten?: string
          thu_tu?: number
          trach_nhiem?: string | null
        }
        Relationships: []
      }
      khach_anh: {
        Row: {
          duong_dan: string
          ghi_chu: string | null
          het_han: string | null
          id: string
          khach_id: string
          lark_file_token: string | null
          lark_loi: string | null
          lark_record_id: string | null
          lark_so_lan: number
          lark_trang_thai: string
          lark_xong_luc: string | null
          van_ban: string | null
          van_ban_luc: string | null
          loai: string
          ngay_chup: string
          tao_boi: string | null
          tao_luc: string
        }
        Insert: {
          duong_dan: string
          ghi_chu?: string | null
          het_han?: string | null
          id?: string
          khach_id: string
          lark_file_token?: string | null
          lark_loi?: string | null
          lark_record_id?: string | null
          lark_so_lan?: number
          lark_trang_thai?: string
          lark_xong_luc?: string | null
          van_ban?: string | null
          van_ban_luc?: string | null
          loai?: string
          ngay_chup?: string
          tao_boi?: string | null
          tao_luc?: string
        }
        Update: {
          duong_dan?: string
          ghi_chu?: string | null
          het_han?: string | null
          id?: string
          khach_id?: string
          lark_file_token?: string | null
          lark_loi?: string | null
          lark_record_id?: string | null
          lark_so_lan?: number
          lark_trang_thai?: string
          lark_xong_luc?: string | null
          van_ban?: string | null
          van_ban_luc?: string | null
          loai?: string
          ngay_chup?: string
          tao_boi?: string | null
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "khach_anh_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_anh_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_anh_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      khach_anh_luu_tru: {
        Row: {
          cap_nhat_luc: string
          khach_id: string
          so_anh: number
        }
        Insert: {
          cap_nhat_luc?: string
          khach_id: string
          so_anh: number
        }
        Update: {
          cap_nhat_luc?: string
          khach_id?: string
          so_anh?: number
        }
        Relationships: [
          {
            foreignKeyName: "khach_anh_luu_tru_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: true
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_anh_luu_tru_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: true
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
        ]
      }
      khach_diem_so: {
        Row: {
          chi_nhanh_id: string | null
          hoa_don_id: string | null
          hoa_don_sh_id: number | null
          id: number
          khach_id: string
          la_lich_su: boolean
          loai: string
          ly_do: string | null
          ma_hoa_don_sh: string | null
          nguoi_id: string | null
          nguoi_tao_ten: string | null
          nhap_dot: string | null
          sh_id: number | null
          sh_loai: string | null
          so_diem: number
          so_du_sau_sh: number | null
          so_du_truoc_sh: number | null
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          hoa_don_id?: string | null
          hoa_don_sh_id?: number | null
          id?: never
          khach_id: string
          la_lich_su?: boolean
          loai: string
          ly_do?: string | null
          ma_hoa_don_sh?: string | null
          nguoi_id?: string | null
          nguoi_tao_ten?: string | null
          nhap_dot?: string | null
          sh_id?: number | null
          sh_loai?: string | null
          so_diem: number
          so_du_sau_sh?: number | null
          so_du_truoc_sh?: number | null
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string | null
          hoa_don_id?: string | null
          hoa_don_sh_id?: number | null
          id?: never
          khach_id?: string
          la_lich_su?: boolean
          loai?: string
          ly_do?: string | null
          ma_hoa_don_sh?: string | null
          nguoi_id?: string | null
          nguoi_tao_ten?: string | null
          nhap_dot?: string | null
          sh_id?: number | null
          sh_loai?: string | null
          so_diem?: number
          so_du_sau_sh?: number | null
          so_du_truoc_sh?: number | null
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "khach_diem_so_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_diem_so_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_diem_so_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_diem_so_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_diem_so_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      khach_ghi_chu: {
        Row: {
          bac_si_id: string | null
          id: string
          ket_qua: string | null
          khach_id: string
          loai: string
          nhap_dot: string | null
          phuong_an: string | null
          sh_id: number | null
          tao_boi: string | null
          tao_luc: string
          tinh_trang: string | null
          yeu_cau: string | null
        }
        Insert: {
          bac_si_id?: string | null
          id?: string
          ket_qua?: string | null
          khach_id: string
          loai?: string
          nhap_dot?: string | null
          phuong_an?: string | null
          sh_id?: number | null
          tao_boi?: string | null
          tao_luc?: string
          tinh_trang?: string | null
          yeu_cau?: string | null
        }
        Update: {
          bac_si_id?: string | null
          id?: string
          ket_qua?: string | null
          khach_id?: string
          loai?: string
          nhap_dot?: string | null
          phuong_an?: string | null
          sh_id?: number | null
          tao_boi?: string | null
          tao_luc?: string
          tinh_trang?: string | null
          yeu_cau?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "khach_ghi_chu_bac_si_id_fkey"
            columns: ["bac_si_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_ghi_chu_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_ghi_chu_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_ghi_chu_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "khach_ghi_chu_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      ket_noi_hoa_don_dien_tu: {
        Row: {
          dia_chi_may_chu: string | null
          id: boolean
          khoa_cuoi4: string | null
          khoa_ma_hoa: string | null
          ky_hieu_mac_dinh: string | null
          ma_so_thue: string
          mau_so_mac_dinh: string | null
          nguoi_id: string | null
          nha_cung_cap: string
          sua_luc: string
          ten_dang_nhap: string | null
        }
        Insert: {
          dia_chi_may_chu?: string | null
          id?: boolean
          khoa_cuoi4?: string | null
          khoa_ma_hoa?: string | null
          ky_hieu_mac_dinh?: string | null
          ma_so_thue: string
          mau_so_mac_dinh?: string | null
          nguoi_id?: string | null
          nha_cung_cap: string
          sua_luc?: string
          ten_dang_nhap?: string | null
        }
        Update: {
          dia_chi_may_chu?: string | null
          id?: boolean
          khoa_cuoi4?: string | null
          khoa_ma_hoa?: string | null
          ky_hieu_mac_dinh?: string | null
          ma_so_thue?: string
          mau_so_mac_dinh?: string | null
          nguoi_id?: string | null
          nha_cung_cap?: string
          sua_luc?: string
          ten_dang_nhap?: string | null
        }
        Relationships: []
      }
      khach_hang: {
        Row: {
          nguon_lead_id: string | null
          lead_dau_id: string | null
          chien_dich_dau_id: string | null
          doi_tac_id: string | null
          an_sh_xoa: boolean
          anh_dai_dien_url: string | null
          can_nang_kg: number | null
          cap_nhat_luc: string
          chi_nhanh_id: string
          chieu_cao_cm: number | null
          co_so_goc: string | null
          cong_no_goc: number | null
          cong_ty: string | null
          danh_dau_mat: boolean
          dia_chi: string | null
          diem_goc: number | null
          diem_so_du: number
          dien_thoai: string
          dong_y_dung_hinh: boolean
          dong_y_dung_hinh_luc: string | null
          email: string | null
          facebook: string | null
          ghi_chu: string | null
          gioi_tinh: string | null
          hang_goc: string | null
          ho_ten: string
          ho_ten_khong_dau: string | null
          id: string
          khong_gui_zns: boolean
          lan_den_cuoi: string | null
          ma: string
          ma_so_thue: string | null
          ma_the_giay: string | null
          ma_vung_sdt: string | null
          ngay_sinh: string | null
          nghe_nghiep: string | null
          nguoi_gioi_thieu_id: string | null
          nguoi_phu_trach_id: string
          nguon: string
          nguon_chi_tiet: string | null
          nhap_dot: string | null
          quan_huyen: string | null
          quoc_gia: string | null
          sdt_phu: string | null
          sh_id: number | null
          so_lan_den_goc: number | null
          tao_boi: string | null
          tao_luc: string
          tinh_thanh: string | null
          tong_checkin_goc: number | null
          tong_chi_goc: number | null
          tong_dat_lich_goc: number | null
          tong_huy_lich_goc: number | null
          website: string | null
          zalo: string | null
        }
        Insert: {
          nguon_lead_id?: string | null
          lead_dau_id?: string | null
          chien_dich_dau_id?: string | null
          doi_tac_id?: string | null
          an_sh_xoa?: boolean
          anh_dai_dien_url?: string | null
          can_nang_kg?: number | null
          cap_nhat_luc?: string
          chi_nhanh_id: string
          chieu_cao_cm?: number | null
          co_so_goc?: string | null
          cong_no_goc?: number | null
          cong_ty?: string | null
          danh_dau_mat?: boolean
          dia_chi?: string | null
          diem_goc?: number | null
          diem_so_du?: number
          dien_thoai: string
          dong_y_dung_hinh?: boolean
          dong_y_dung_hinh_luc?: string | null
          email?: string | null
          facebook?: string | null
          ghi_chu?: string | null
          gioi_tinh?: string | null
          hang_goc?: string | null
          ho_ten: string
          ho_ten_khong_dau?: string | null
          id?: string
          khong_gui_zns?: boolean
          lan_den_cuoi?: string | null
          ma: string
          ma_so_thue?: string | null
          ma_the_giay?: string | null
          ma_vung_sdt?: string | null
          ngay_sinh?: string | null
          nghe_nghiep?: string | null
          nguoi_gioi_thieu_id?: string | null
          nguoi_phu_trach_id: string
          nguon: string
          nguon_chi_tiet?: string | null
          nhap_dot?: string | null
          quan_huyen?: string | null
          quoc_gia?: string | null
          sdt_phu?: string | null
          sh_id?: number | null
          so_lan_den_goc?: number | null
          tao_boi?: string | null
          tao_luc?: string
          tinh_thanh?: string | null
          tong_checkin_goc?: number | null
          tong_chi_goc?: number | null
          tong_dat_lich_goc?: number | null
          tong_huy_lich_goc?: number | null
          website?: string | null
          zalo?: string | null
        }
        Update: {
          nguon_lead_id?: string | null
          lead_dau_id?: string | null
          chien_dich_dau_id?: string | null
          doi_tac_id?: string | null
          an_sh_xoa?: boolean
          anh_dai_dien_url?: string | null
          can_nang_kg?: number | null
          cap_nhat_luc?: string
          chi_nhanh_id?: string
          chieu_cao_cm?: number | null
          co_so_goc?: string | null
          cong_no_goc?: number | null
          cong_ty?: string | null
          danh_dau_mat?: boolean
          dia_chi?: string | null
          diem_goc?: number | null
          diem_so_du?: number
          dien_thoai?: string
          dong_y_dung_hinh?: boolean
          dong_y_dung_hinh_luc?: string | null
          email?: string | null
          facebook?: string | null
          ghi_chu?: string | null
          gioi_tinh?: string | null
          hang_goc?: string | null
          ho_ten?: string
          ho_ten_khong_dau?: string | null
          id?: string
          khong_gui_zns?: boolean
          lan_den_cuoi?: string | null
          ma?: string
          ma_so_thue?: string | null
          ma_the_giay?: string | null
          ma_vung_sdt?: string | null
          ngay_sinh?: string | null
          nghe_nghiep?: string | null
          nguoi_gioi_thieu_id?: string | null
          nguoi_phu_trach_id?: string
          nguon?: string
          nguon_chi_tiet?: string | null
          nhap_dot?: string | null
          quan_huyen?: string | null
          quoc_gia?: string | null
          sdt_phu?: string | null
          sh_id?: number | null
          so_lan_den_goc?: number | null
          tao_boi?: string | null
          tao_luc?: string
          tinh_thanh?: string | null
          tong_checkin_goc?: number | null
          tong_chi_goc?: number | null
          tong_dat_lich_goc?: number | null
          tong_huy_lich_goc?: number | null
          website?: string | null
          zalo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "khach_hang_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_hang_goc_fkey"
            columns: ["hang_goc"]
            isOneToOne: false
            referencedRelation: "hang_khach"
            referencedColumns: ["ten"]
          },
          {
            foreignKeyName: "khach_hang_nguoi_gioi_thieu_id_fkey"
            columns: ["nguoi_gioi_thieu_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_nguoi_gioi_thieu_id_fkey"
            columns: ["nguoi_gioi_thieu_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_nguoi_phu_trach_id_fkey"
            columns: ["nguoi_phu_trach_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "khach_hang_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      khach_nguoi_than: {
        Row: {
          dien_thoai: string | null
          ho_ten: string
          id: string
          khach_id: string
          nhap_dot: string | null
          quan_he: string | null
        }
        Insert: {
          dien_thoai?: string | null
          ho_ten: string
          id?: string
          khach_id: string
          nhap_dot?: string | null
          quan_he?: string | null
        }
        Update: {
          dien_thoai?: string | null
          ho_ten?: string
          id?: string
          khach_id?: string
          nhap_dot?: string | null
          quan_he?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "khach_nguoi_than_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nguoi_than_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nguoi_than_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      khach_nhac: {
        Row: {
          cac_ngay_nhac: Json | null
          chi_nhanh_id: string | null
          dich_vu_ten: string | null
          ghi_chu: string | null
          hoan_thanh_luc: string | null
          id: string
          khach_id: string
          kieu_lap: string | null
          la_lich_su: boolean
          ngay_nhac: string | null
          nguoi_phu_trach_ten: string | null
          nguoi_tao_ten: string | null
          nhap_dot: string | null
          noi_dung: string | null
          sh_id: number | null
          sh_trang_thai: string | null
          so_cuoc_goi: number | null
          so_lan_lap: number | null
          tao_luc: string
          trang_thai: string
          dich_vu_id: string | null
          nguoi_phu_trach_id: string | null
          nguoi_tao_id: string | null
          lap_khoang: number | null
          xu_ly_boi: string | null
          xu_ly_luc: string | null
        }
        Insert: {
          cac_ngay_nhac?: Json | null
          chi_nhanh_id?: string | null
          dich_vu_ten?: string | null
          ghi_chu?: string | null
          hoan_thanh_luc?: string | null
          id?: string
          khach_id: string
          kieu_lap?: string | null
          la_lich_su?: boolean
          ngay_nhac?: string | null
          nguoi_phu_trach_ten?: string | null
          nguoi_tao_ten?: string | null
          nhap_dot?: string | null
          noi_dung?: string | null
          sh_id?: number | null
          sh_trang_thai?: string | null
          so_cuoc_goi?: number | null
          so_lan_lap?: number | null
          tao_luc?: string
          trang_thai?: string
          dich_vu_id?: string | null
          nguoi_phu_trach_id?: string | null
          nguoi_tao_id?: string | null
          lap_khoang?: number | null
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
        }
        Update: {
          cac_ngay_nhac?: Json | null
          chi_nhanh_id?: string | null
          dich_vu_ten?: string | null
          ghi_chu?: string | null
          hoan_thanh_luc?: string | null
          id?: string
          khach_id?: string
          kieu_lap?: string | null
          la_lich_su?: boolean
          ngay_nhac?: string | null
          nguoi_phu_trach_ten?: string | null
          nguoi_tao_ten?: string | null
          nhap_dot?: string | null
          noi_dung?: string | null
          sh_id?: number | null
          sh_trang_thai?: string | null
          so_cuoc_goi?: number | null
          so_lan_lap?: number | null
          tao_luc?: string
          trang_thai?: string
          dich_vu_id?: string | null
          nguoi_phu_trach_id?: string | null
          nguoi_tao_id?: string | null
          lap_khoang?: number | null
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "khach_nhac_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nhac_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nhac_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nhac_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      khach_nhom: {
        Row: {
          gan_luc: string
          khach_id: string
          nhap_dot: string | null
          nhom_id: string
        }
        Insert: {
          gan_luc?: string
          khach_id: string
          nhap_dot?: string | null
          nhom_id: string
        }
        Update: {
          gan_luc?: string
          khach_id?: string
          nhap_dot?: string | null
          nhom_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "khach_nhom_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nhom_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_nhom_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "khach_nhom_nhom_id_fkey"
            columns: ["nhom_id"]
            isOneToOne: false
            referencedRelation: "nhom_khach"
            referencedColumns: ["id"]
          },
        ]
      }
      khach_quan_tam: {
        Row: {
          dich_vu_id: string
          khach_id: string
        }
        Insert: {
          dich_vu_id: string
          khach_id: string
        }
        Update: {
          dich_vu_id?: string
          khach_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "khach_quan_tam_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_quan_tam_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_quan_tam_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
        ]
      }
      khieu_nai: {
        Row: {
          bien_chung_id: string | null
          buoi_id: string | null
          cach_xac_nhan: string | null
          can_duyet: boolean
          chi_nhanh_id: string | null
          chi_phi: number
          co_chi_phi: boolean
          danh_gia_sau_dt_id: string | null
          de_xuat_luc: string | null
          dich_vu_id: string | null
          dong_luc: string | null
          duyet_luc: string | null
          hoa_don_id: string | null
          id: string
          kenh: string
          khach_id: string
          khach_xac_nhan: boolean
          loai: string
          ly_do_tra_lai: string | null
          ma: string
          nguoi_de_xuat_id: string | null
          nguoi_duyet_id: string | null
          nguoi_tiep_nhan_id: string
          nguyen_nhan: string | null
          nguyen_nhan_goc: string | null
          noi_dung: string
          phong_ngua: string | null
          phuong_an: string | null
          tao_luc: string
          tiep_nhan_luc: string
          trang_thai: string
        }
        Insert: {
          bien_chung_id?: string | null
          buoi_id?: string | null
          cach_xac_nhan?: string | null
          can_duyet?: boolean
          chi_nhanh_id?: string | null
          chi_phi?: number
          co_chi_phi?: boolean
          danh_gia_sau_dt_id?: string | null
          de_xuat_luc?: string | null
          dich_vu_id?: string | null
          dong_luc?: string | null
          duyet_luc?: string | null
          hoa_don_id?: string | null
          id?: string
          kenh?: string
          khach_id: string
          khach_xac_nhan?: boolean
          loai: string
          ly_do_tra_lai?: string | null
          ma: string
          nguoi_de_xuat_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_tiep_nhan_id: string
          nguyen_nhan?: string | null
          nguyen_nhan_goc?: string | null
          noi_dung: string
          phong_ngua?: string | null
          phuong_an?: string | null
          tao_luc?: string
          tiep_nhan_luc?: string
          trang_thai?: string
        }
        Update: {
          bien_chung_id?: string | null
          buoi_id?: string | null
          cach_xac_nhan?: string | null
          can_duyet?: boolean
          chi_nhanh_id?: string | null
          chi_phi?: number
          co_chi_phi?: boolean
          danh_gia_sau_dt_id?: string | null
          de_xuat_luc?: string | null
          dich_vu_id?: string | null
          dong_luc?: string | null
          duyet_luc?: string | null
          hoa_don_id?: string | null
          id?: string
          kenh?: string
          khach_id?: string
          khach_xac_nhan?: boolean
          loai?: string
          ly_do_tra_lai?: string | null
          ma?: string
          nguoi_de_xuat_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_tiep_nhan_id?: string
          nguyen_nhan?: string | null
          nguyen_nhan_goc?: string | null
          noi_dung?: string
          phong_ngua?: string | null
          phuong_an?: string | null
          tao_luc?: string
          tiep_nhan_luc?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "khieu_nai_bien_chung_id_fkey"
            columns: ["bien_chung_id"]
            isOneToOne: false
            referencedRelation: "bien_chung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_buoi_id_fkey"
            columns: ["buoi_id"]
            isOneToOne: false
            referencedRelation: "buoi_thuc_hien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_danh_gia_sau_dt_id_fkey"
            columns: ["danh_gia_sau_dt_id"]
            isOneToOne: false
            referencedRelation: "danh_gia_sau_dieu_tri"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "khieu_nai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "khieu_nai_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_nguoi_de_xuat_id_fkey"
            columns: ["nguoi_de_xuat_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khieu_nai_nguoi_tiep_nhan_id_fkey"
            columns: ["nguoi_tiep_nhan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      kho_noi_bo_so_cai: {
        Row: { chi_nhanh_id: string; don_gia: number | null; ghi_chu: string | null; id: number; loai: string; ma: string; nguoi_id: string; san_pham_id: string; so_luong: number; tao_luc: string }
        Insert: { chi_nhanh_id: string; don_gia?: number | null; ghi_chu?: string | null; id?: never; loai: string; ma: string; nguoi_id: string; san_pham_id: string; so_luong: number; tao_luc?: string }
        Update: { chi_nhanh_id?: string; don_gia?: number | null; ghi_chu?: string | null; id?: never; loai?: string; ma?: string; nguoi_id?: string; san_pham_id?: string; so_luong?: number; tao_luc?: string }
        Relationships: []
      }
      kho_ton_sh_tham_chieu: {
        Row: {
          chi_nhanh_id: string
          nap_luc: string
          nguon: string
          san_pham_id: string | null
          sh_id: number
          ten_sh: string
          ton_cuoi: number
        }
        Insert: {
          chi_nhanh_id: string
          nap_luc?: string
          nguon?: string
          san_pham_id?: string | null
          sh_id: number
          ten_sh: string
          ton_cuoi: number
        }
        Update: {
          chi_nhanh_id?: string
          nap_luc?: string
          nguon?: string
          san_pham_id?: string | null
          sh_id?: number
          ten_sh?: string
          ton_cuoi?: number
        }
        Relationships: [
          {
            foreignKeyName: "kho_ton_sh_tham_chieu_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_ton_sh_tham_chieu_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      kho_so_cai: {
        Row: {
          chi_nhanh_id: string
          don_gia: number | null
          ghi_chu: string | null
          han_dung: string | null
          hoa_don_id: string | null
          id: number
          loai: string
          nguoi_id: string | null
          phieu_cap_id: string | null
          san_pham_id: string
          so_lo: string | null
          so_luong: number
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id: string
          don_gia?: number | null
          ghi_chu?: string | null
          han_dung?: string | null
          hoa_don_id?: string | null
          id?: never
          loai: string
          nguoi_id?: string | null
          phieu_cap_id?: string | null
          san_pham_id: string
          so_lo?: string | null
          so_luong: number
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string
          don_gia?: number | null
          ghi_chu?: string | null
          han_dung?: string | null
          hoa_don_id?: string | null
          id?: never
          loai?: string
          nguoi_id?: string | null
          phieu_cap_id?: string | null
          san_pham_id?: string
          so_lo?: string | null
          so_luong?: number
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "kho_so_cai_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_so_cai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_so_cai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "kho_so_cai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "kho_so_cai_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_so_cai_phieu_fk"
            columns: ["phieu_cap_id"]
            isOneToOne: false
            referencedRelation: "phieu_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_so_cai_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      ky_ke_toan: {
        Row: {
          ghi_chu: string | null
          khoa_boi: string | null
          khoa_luc: string | null
          ly_do_mo_lai: string | null
          mo_lai_boi: string | null
          mo_lai_luc: string | null
          thang: string
          trang_thai: string
        }
        Insert: {
          ghi_chu?: string | null
          khoa_boi?: string | null
          khoa_luc?: string | null
          ly_do_mo_lai?: string | null
          mo_lai_boi?: string | null
          mo_lai_luc?: string | null
          thang: string
          trang_thai?: string
        }
        Update: {
          ghi_chu?: string | null
          khoa_boi?: string | null
          khoa_luc?: string | null
          ly_do_mo_lai?: string | null
          mo_lai_boi?: string | null
          mo_lai_luc?: string | null
          thang?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "ky_ke_toan_khoa_boi_fkey"
            columns: ["khoa_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ky_ke_toan_mo_lai_boi_fkey"
            columns: ["mo_lai_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      ky_ke_toan_nhat_ky: {
        Row: {
          hanh_dong: string
          id: number
          luc: string
          ly_do: string | null
          nguoi_id: string | null
          thang: string
        }
        Insert: {
          hanh_dong: string
          id?: never
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          thang: string
        }
        Update: {
          hanh_dong?: string
          id?: never
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          thang?: string
        }
        Relationships: [
          {
            foreignKeyName: "ky_ke_toan_nhat_ky_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      ky_luong: {
        Row: {
          chi_luc: string | null
          cong_chuan: number
          duyet_luc: string | null
          ghi_chu: string | null
          id: string
          lap_luc: string
          nam: number
          nguoi_chi_id: string | null
          nguoi_duyet_id: string | null
          nguoi_lap_id: string
          so_quy_id: string | null
          thang: number
          trang_thai: string
        }
        Insert: {
          chi_luc?: string | null
          cong_chuan?: number
          duyet_luc?: string | null
          ghi_chu?: string | null
          id?: string
          lap_luc?: string
          nam: number
          nguoi_chi_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_lap_id: string
          so_quy_id?: string | null
          thang: number
          trang_thai?: string
        }
        Update: {
          chi_luc?: string | null
          cong_chuan?: number
          duyet_luc?: string | null
          ghi_chu?: string | null
          id?: string
          lap_luc?: string
          nam?: number
          nguoi_chi_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_lap_id?: string
          so_quy_id?: string | null
          thang?: number
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "ky_luong_nguoi_chi_id_fkey"
            columns: ["nguoi_chi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ky_luong_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ky_luong_nguoi_lap_id_fkey"
            columns: ["nguoi_lap_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ky_luong_so_quy_id_fkey"
            columns: ["so_quy_id"]
            isOneToOne: false
            referencedRelation: "so_quy"
            referencedColumns: ["id"]
          },
        ]
      }
      lead: {
        Row: {
          lien_he_dau_luc: string | null
          so_lan_lien_he: number
          ma_ngoai: string | null
          the_nguon: string[]
          ad_id: string | null
          utm_source: string | null
          utm_medium: string | null
          utm_campaign: string | null
          utm_content: string | null
          cap_nhat_luc: string
          chi_nhanh_id: string
          chien_dich_id: string | null
          dich_vu_quan_tam: string | null
          doi_tac_id: string | null
          dong_luc: string | null
          email: string | null
          gia_tri_du_kien: number
          giai_doan_id: string
          giai_doan_luc: string
          ho_ten: string
          id: string
          ket_qua: string
          khach_id: string | null
          link_id: string | null
          ly_do: string | null
          ly_do_thua_id: string | null
          ma: string
          nguon_id: string
          nhu_cau: string | null
          owner_id: string | null
          owner_xac_nhan_luc: string | null
          sdt: string
          sua_boi: string | null
          tao_boi: string | null
          tao_luc: string
          thoi_diem_phat_sinh: string
          trang_thai_lien_he: string
          trang_thai_phan_bo: string
          loai_co_hoi: string
        }
        Insert: {
          lien_he_dau_luc?: string | null
          so_lan_lien_he?: number
          ma_ngoai?: string | null
          the_nguon?: string[]
          ad_id?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          cap_nhat_luc?: string
          chi_nhanh_id: string
          chien_dich_id?: string | null
          dich_vu_quan_tam?: string | null
          doi_tac_id?: string | null
          dong_luc?: string | null
          email?: string | null
          gia_tri_du_kien?: number
          giai_doan_id?: string
          giai_doan_luc?: string
          ho_ten: string
          id?: string
          ket_qua?: string
          khach_id?: string | null
          link_id?: string | null
          ly_do?: string | null
          ly_do_thua_id?: string | null
          ma: string
          nguon_id: string
          nhu_cau?: string | null
          owner_id?: string | null
          owner_xac_nhan_luc?: string | null
          sdt: string
          sua_boi?: string | null
          tao_boi?: string | null
          tao_luc?: string
          thoi_diem_phat_sinh?: string
          trang_thai_lien_he?: string
          trang_thai_phan_bo?: string
          loai_co_hoi?: string
        }
        Update: {
          lien_he_dau_luc?: string | null
          so_lan_lien_he?: number
          ma_ngoai?: string | null
          the_nguon?: string[]
          ad_id?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          cap_nhat_luc?: string
          chi_nhanh_id?: string
          chien_dich_id?: string | null
          dich_vu_quan_tam?: string | null
          doi_tac_id?: string | null
          dong_luc?: string | null
          email?: string | null
          gia_tri_du_kien?: number
          giai_doan_id?: string
          giai_doan_luc?: string
          ho_ten?: string
          id?: string
          ket_qua?: string
          khach_id?: string | null
          link_id?: string | null
          ly_do?: string | null
          ly_do_thua_id?: string | null
          ma?: string
          nguon_id?: string
          nhu_cau?: string | null
          owner_id?: string | null
          owner_xac_nhan_luc?: string | null
          sdt?: string
          sua_boi?: string | null
          tao_boi?: string | null
          tao_luc?: string
          thoi_diem_phat_sinh?: string
          trang_thai_lien_he?: string
          trang_thai_phan_bo?: string
          loai_co_hoi?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_chien_dich_id_fkey"
            columns: ["chien_dich_id"]
            isOneToOne: false
            referencedRelation: "chien_dich"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_doi_tac_id_fkey"
            columns: ["doi_tac_id"]
            isOneToOne: false
            referencedRelation: "doi_tac_gt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "link_theo_doi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_nguon_id_fkey"
            columns: ["nguon_id"]
            isOneToOne: false
            referencedRelation: "nguon_lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_giai_doan: {
        Row: {
          dang_dung: boolean
          id: string
          la_thang: boolean
          la_thua: boolean
          ma: string | null
          mau: string
          phien_ban: number
          sla_phut: number | null
          tao_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          dang_dung?: boolean
          id?: string
          la_thang?: boolean
          la_thua?: boolean
          ma?: string | null
          mau?: string
          phien_ban?: number
          sla_phut?: number | null
          tao_luc?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          dang_dung?: boolean
          id?: string
          la_thang?: boolean
          la_thua?: boolean
          ma?: string | null
          mau?: string
          phien_ban?: number
          sla_phut?: number | null
          tao_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      lead_hoat_dong: {
        Row: {
          id: number
          lead_id: string
          loai: string
          nguoi_id: string | null
          noi_dung: string | null
          tao_luc: string
        }
        Insert: {
          id?: number
          lead_id: string
          loai: string
          nguoi_id?: string | null
          noi_dung?: string | null
          tao_luc?: string
        }
        Update: {
          id?: number
          lead_id?: string
          loai?: string
          nguoi_id?: string | null
          noi_dung?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      lead_ly_do_thua: {
        Row: {
          dang_dung: boolean
          id: string
          ma: string | null
          tao_luc: string
          ten: string
          thu_tu: number
        }
        Insert: {
          dang_dung?: boolean
          id?: string
          ma?: string | null
          tao_luc?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          dang_dung?: boolean
          id?: string
          ma?: string | null
          tao_luc?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      lead_nguoi_ho_tro: {
        Row: {
          lead_id: string
          nhan_vien_id: string
          tao_luc: string
          them_boi: string | null
        }
        Insert: {
          lead_id: string
          nhan_vien_id: string
          tao_luc?: string
          them_boi?: string | null
        }
        Update: {
          lead_id?: string
          nhan_vien_id?: string
          tao_luc?: string
          them_boi?: string | null
        }
        Relationships: []
      }
      lead_nguoi_nhan: {
        Row: {
          chi_nhanh_id: string
          dang_truc: boolean
          lan_giao_cuoi: string | null
          nhan_vien_id: string
          so_lan_giao: number
          tao_boi: string | null
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id: string
          dang_truc?: boolean
          lan_giao_cuoi?: string | null
          nhan_vien_id: string
          so_lan_giao?: number
          tao_boi?: string | null
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string
          dang_truc?: boolean
          lan_giao_cuoi?: string | null
          nhan_vien_id?: string
          so_lan_giao?: number
          tao_boi?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      lead_nguoi_theo_doi: {
        Row: {
          chi_nhanh_id: string
          nhan_vien_id: string
          tao_boi: string | null
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id: string
          nhan_vien_id: string
          tao_boi?: string | null
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string
          nhan_vien_id?: string
          tao_boi?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      lead_nhac: {
        Row: {
          da_bao_luc: string | null
          dong_luc: string | null
          id: string
          lead_id: string
          nhac_cho_id: string
          nhac_luc: string
          noi_dung: string
          tao_boi: string | null
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          da_bao_luc?: string | null
          dong_luc?: string | null
          id?: string
          lead_id: string
          nhac_cho_id: string
          nhac_luc: string
          noi_dung: string
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          da_bao_luc?: string | null
          dong_luc?: string | null
          id?: string
          lead_id?: string
          nhac_cho_id?: string
          nhac_luc?: string
          noi_dung?: string
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: []
      }
      lead_tac_vu: {
        Row: {
          cong_viec_id: string | null
          dong_boi: string | null
          dong_luc: string | null
          giao_cho_id: string
          han: string | null
          id: string
          lead_id: string
          nguon: string
          tao_boi: string | null
          tao_luc: string
          ten: string
          trang_thai: string
        }
        Insert: {
          cong_viec_id?: string | null
          dong_boi?: string | null
          dong_luc?: string | null
          giao_cho_id: string
          han?: string | null
          id?: string
          lead_id: string
          nguon?: string
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          trang_thai?: string
        }
        Update: {
          cong_viec_id?: string | null
          dong_boi?: string | null
          dong_luc?: string | null
          giao_cho_id?: string
          han?: string | null
          id?: string
          lead_id?: string
          nguon?: string
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          trang_thai?: string
        }
        Relationships: []
      }
      lead_tep: {
        Row: {
          duong_dan: string
          id: string
          kich_thuoc: number
          lead_id: string
          mime: string | null
          nguon: string
          nhan: string
          tao_boi: string | null
          tao_luc: string
          ten: string
        }
        Insert: {
          duong_dan: string
          id?: string
          kich_thuoc?: number
          lead_id: string
          mime?: string | null
          nguon?: string
          nhan?: string
          tao_boi?: string | null
          tao_luc?: string
          ten: string
        }
        Update: {
          duong_dan?: string
          id?: string
          kich_thuoc?: number
          lead_id?: string
          mime?: string | null
          nguon?: string
          nhan?: string
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
        }
        Relationships: []
      }
      lead_lien_he: {
        Row: {
          ghi_chu: string | null
          han_tiep: string | null
          id: number
          kenh: string
          ket_qua: string
          lead_id: string
          nguoi_id: string
          tao_luc: string
        }
        Insert: {
          ghi_chu?: string | null
          han_tiep?: string | null
          id?: never
          kenh: string
          ket_qua: string
          lead_id: string
          nguoi_id: string
          tao_luc?: string
        }
        Update: {
          ghi_chu?: string | null
          han_tiep?: string | null
          id?: never
          kenh?: string
          ket_qua?: string
          lead_id?: string
          nguoi_id?: string
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_lien_he_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_lien_he_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      lich_goi_y_xu_ly: {
        Row: {
          cap_nhat_luc: string
          dich_vu_id: string
          ghi_chu: string | null
          khach_id: string
          lan_cuoi: string
          loai: string
          nguoi_id: string | null
          nhac_id: string | null
          tao_luc: string
          trang_thai: string | null
        }
        Insert: {
          cap_nhat_luc?: string
          dich_vu_id: string
          ghi_chu?: string | null
          khach_id: string
          lan_cuoi: string
          loai: string
          nguoi_id?: string | null
          nhac_id?: string | null
          tao_luc?: string
          trang_thai?: string | null
        }
        Update: {
          cap_nhat_luc?: string
          dich_vu_id?: string
          ghi_chu?: string | null
          khach_id?: string
          lan_cuoi?: string
          loai?: string
          nguoi_id?: string | null
          nhac_id?: string | null
          tao_luc?: string
          trang_thai?: string | null
        }
        Relationships: []
      }
      lich_hen: {
        Row: {
          lead_id: string | null
          nguon_lead_id: string | null
          chien_dich_id: string | null
          doi_tac_id: string | null
          bat_dau: string
          bat_dau_lam_luc: string | null
          cap_nhat_luc: string
          checkin_luc: string | null
          chi_nhanh_id: string
          dich_vu_ten: string | null
          ghi_chu: string | null
          hoa_don_sh_id: number | null
          hoan_thanh_luc: string | null
          huy_luc: string | null
          id: string
          ket_thuc: string
          khach_id: string
          khach_moi: boolean | null
          kieu_lap: string | null
          la_lich_su: boolean
          lap_khoang: number | null
          lap_nhom: string | null
          lap_thu_tu: number | null
          lap_tong: number | null
          loai_lich: string | null
          ly_do_huy: string | null
          ma_dat_lich: string | null
          nguoi_tao_ten: string | null
          nguon: string | null
          nguon_dat: string | null
          nhan_vien_id: string | null
          nhan_vien_ten: string | null
          nhap_dot: string | null
          phong: string | null
          sh_id: number | null
          so_khach: number | null
          sua_boi: string | null
          tao_boi: string | null
          tao_luc: string
          trang_thai: string
          xac_nhan_luc: string | null
        }
        Insert: {
          lead_id?: string | null
          nguon_lead_id?: string | null
          chien_dich_id?: string | null
          doi_tac_id?: string | null
          bat_dau: string
          bat_dau_lam_luc?: string | null
          cap_nhat_luc?: string
          checkin_luc?: string | null
          chi_nhanh_id: string
          dich_vu_ten?: string | null
          ghi_chu?: string | null
          hoa_don_sh_id?: number | null
          hoan_thanh_luc?: string | null
          huy_luc?: string | null
          id?: string
          ket_thuc: string
          khach_id: string
          khach_moi?: boolean | null
          kieu_lap?: string | null
          la_lich_su?: boolean
          lap_khoang?: number | null
          lap_nhom?: string | null
          lap_thu_tu?: number | null
          lap_tong?: number | null
          loai_lich?: string | null
          ly_do_huy?: string | null
          ma_dat_lich?: string | null
          nguoi_tao_ten?: string | null
          nguon?: string | null
          nguon_dat?: string | null
          nhan_vien_id?: string | null
          nhan_vien_ten?: string | null
          nhap_dot?: string | null
          phong?: string | null
          sh_id?: number | null
          so_khach?: number | null
          sua_boi?: string | null
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
          xac_nhan_luc?: string | null
        }
        Update: {
          lead_id?: string | null
          nguon_lead_id?: string | null
          chien_dich_id?: string | null
          doi_tac_id?: string | null
          bat_dau?: string
          bat_dau_lam_luc?: string | null
          cap_nhat_luc?: string
          checkin_luc?: string | null
          chi_nhanh_id?: string
          dich_vu_ten?: string | null
          ghi_chu?: string | null
          hoa_don_sh_id?: number | null
          hoan_thanh_luc?: string | null
          huy_luc?: string | null
          id?: string
          ket_thuc?: string
          khach_id?: string
          khach_moi?: boolean | null
          kieu_lap?: string | null
          la_lich_su?: boolean
          lap_khoang?: number | null
          lap_nhom?: string | null
          lap_thu_tu?: number | null
          lap_tong?: number | null
          loai_lich?: string | null
          ly_do_huy?: string | null
          ma_dat_lich?: string | null
          nguoi_tao_ten?: string | null
          nguon?: string | null
          nguon_dat?: string | null
          nhan_vien_id?: string | null
          nhan_vien_ten?: string | null
          nhap_dot?: string | null
          phong?: string | null
          sh_id?: number | null
          so_khach?: number | null
          sua_boi?: string | null
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
          xac_nhan_luc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lich_hen_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "lich_hen_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      lich_hen_khach: {
        Row: {
          dich_vu_ids: string[]
          id: string
          khach_id: string | null
          lich_id: string
          nhan_vien_id: string | null
          phong: string | null
          tao_luc: string
          ten: string
          thoi_luong_phut: number | null
          thu_tu: number
        }
        Insert: {
          dich_vu_ids?: string[]
          id?: string
          khach_id?: string | null
          lich_id: string
          nhan_vien_id?: string | null
          phong?: string | null
          tao_luc?: string
          ten: string
          thoi_luong_phut?: number | null
          thu_tu: number
        }
        Update: {
          dich_vu_ids?: string[]
          id?: string
          khach_id?: string | null
          lich_id?: string
          nhan_vien_id?: string | null
          phong?: string | null
          tao_luc?: string
          ten?: string
          thoi_luong_phut?: number | null
          thu_tu?: number
        }
        Relationships: [
          {
            foreignKeyName: "lich_hen_khach_lich_id_fkey"
            columns: ["lich_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_khach_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_khach_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      lich_hen_lich_su: {
        Row: {
          chi_nhanh_id: string | null
          hanh_dong: string
          id: number
          khach_id: string | null
          lich_id: string
          luc: string
          nguoi_id: string | null
          nguoi_ten: string
          thay_doi: Json
        }
        Insert: {
          chi_nhanh_id?: string | null
          hanh_dong: string
          id?: never
          khach_id?: string | null
          lich_id: string
          luc?: string
          nguoi_id?: string | null
          nguoi_ten: string
          thay_doi?: Json
        }
        Update: {
          chi_nhanh_id?: string | null
          hanh_dong?: string
          id?: never
          khach_id?: string | null
          lich_id?: string
          luc?: string
          nguoi_id?: string | null
          nguoi_ten?: string
          thay_doi?: Json
        }
        Relationships: []
      }
      lich_hen_dich_vu: {
        Row: {
          dich_vu_id: string
          lich_id: string
          nhap_dot: string | null
          so_luong: number
        }
        Insert: {
          dich_vu_id: string
          lich_id: string
          nhap_dot?: string | null
          so_luong?: number
        }
        Update: {
          dich_vu_id?: string
          lich_id?: string
          nhap_dot?: string | null
          so_luong?: number
        }
        Relationships: [
          {
            foreignKeyName: "lich_hen_dich_vu_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_dich_vu_lich_id_fkey"
            columns: ["lich_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lich_hen_dich_vu_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      link_theo_doi: {
        Row: {
          chien_dich_id: string | null
          dich_den: string
          doi_tac_id: string | null
          hoat_dong: boolean
          id: string
          luot_click: number
          ma: string
          nguoi_id: string | null
          nguon_id: string | null
          tao_luc: string
          ten: string
        }
        Insert: {
          chien_dich_id?: string | null
          dich_den: string
          doi_tac_id?: string | null
          hoat_dong?: boolean
          id?: string
          luot_click?: number
          ma: string
          nguoi_id?: string | null
          nguon_id?: string | null
          tao_luc?: string
          ten: string
        }
        Update: {
          chien_dich_id?: string | null
          dich_den?: string
          doi_tac_id?: string | null
          hoat_dong?: boolean
          id?: string
          luot_click?: number
          ma?: string
          nguoi_id?: string | null
          nguon_id?: string | null
          tao_luc?: string
          ten?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_theo_doi_chien_dich_id_fkey"
            columns: ["chien_dich_id"]
            isOneToOne: false
            referencedRelation: "chien_dich"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "link_theo_doi_doi_tac_id_fkey"
            columns: ["doi_tac_id"]
            isOneToOne: false
            referencedRelation: "doi_tac_gt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "link_theo_doi_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "link_theo_doi_nguon_id_fkey"
            columns: ["nguon_id"]
            isOneToOne: false
            referencedRelation: "nguon_lead"
            referencedColumns: ["id"]
          },
        ]
      }
      loai_thu_chi: {
        Row: {
          hang_muc: string | null
          ma: string | null
          thay_bang_id: string | null
          nhom: string | null
          he_thong: boolean
          hoat_dong: boolean
          huong: string
          id: string
          ten: string
          thu_tu: number
        }
        Insert: {
          hang_muc?: string | null
          ma?: string | null
          thay_bang_id?: string | null
          nhom?: string | null
          he_thong?: boolean
          hoat_dong?: boolean
          huong: string
          id?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          hang_muc?: string | null
          ma?: string | null
          thay_bang_id?: string | null
          nhom?: string | null
          he_thong?: boolean
          hoat_dong?: boolean
          huong?: string
          id?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      luong_khoan: {
        Row: {
          id: string
          ky_id: string
          loai: string
          nguoi_id: string
          nhan_vien_id: string
          so_tien: number
          tao_luc: string
          tieu_de: string
        }
        Insert: {
          id?: string
          ky_id: string
          loai: string
          nguoi_id: string
          nhan_vien_id: string
          so_tien: number
          tao_luc?: string
          tieu_de: string
        }
        Update: {
          id?: string
          ky_id?: string
          loai?: string
          nguoi_id?: string
          nhan_vien_id?: string
          so_tien?: number
          tao_luc?: string
          tieu_de?: string
        }
        Relationships: [
          {
            foreignKeyName: "luong_khoan_ky_id_fkey"
            columns: ["ky_id"]
            isOneToOne: false
            referencedRelation: "ky_luong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "luong_khoan_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "luong_khoan_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_chat_ngay: {
        Row: {
          bo_lo: number | null
          co_sdt: number
          hoi_thoai: number
          id: string
          khoa: string
          loai: string
          ngay: string
          phan_hoi_trung_vi_giay: number | null
          tao_luc: string
        }
        Insert: {
          bo_lo?: number | null
          co_sdt?: number
          hoi_thoai?: number
          id?: string
          khoa: string
          loai: string
          ngay: string
          phan_hoi_trung_vi_giay?: number | null
          tao_luc?: string
        }
        Update: {
          bo_lo?: number | null
          co_sdt?: number
          hoi_thoai?: number
          id?: string
          khoa?: string
          loai?: string
          ngay?: string
          phan_hoi_trung_vi_giay?: number | null
          tao_luc?: string
        }
        Relationships: []
      }
      muc_phat_cham_cong: {
        Row: {
          den_phut: number | null
          id: string
          loai: string
          so_tien: number
          trang_thai: string
          tu_phut: number
        }
        Insert: {
          den_phut?: number | null
          id?: string
          loai: string
          so_tien: number
          trang_thai?: string
          tu_phut: number
        }
        Update: {
          den_phut?: number | null
          id?: string
          loai?: string
          so_tien?: number
          trang_thai?: string
          tu_phut?: number
        }
        Relationships: []
      }
      ncc_so_cai: {
        Row: {
          don_mua_id: string | null
          ghi_chu: string | null
          id: number
          loai: string
          ncc_id: string
          ngay: string
          nguoi_id: string | null
          so_quy_id: string | null
          so_tien: number
          tao_luc: string
        }
        Insert: {
          don_mua_id?: string | null
          ghi_chu?: string | null
          id?: never
          loai: string
          ncc_id: string
          ngay?: string
          nguoi_id?: string | null
          so_quy_id?: string | null
          so_tien: number
          tao_luc?: string
        }
        Update: {
          don_mua_id?: string | null
          ghi_chu?: string | null
          id?: never
          loai?: string
          ncc_id?: string
          ngay?: string
          nguoi_id?: string | null
          so_quy_id?: string | null
          so_tien?: number
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "ncc_so_cai_don_mua_id_fkey"
            columns: ["don_mua_id"]
            isOneToOne: false
            referencedRelation: "don_mua"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ncc_so_cai_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "nha_cung_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ncc_so_cai_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "v_cong_no_ncc"
            referencedColumns: ["ncc_id"]
          },
          {
            foreignKeyName: "ncc_so_cai_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ncc_so_cai_so_quy_id_fkey"
            columns: ["so_quy_id"]
            isOneToOne: false
            referencedRelation: "so_quy"
            referencedColumns: ["id"]
          },
        ]
      }
      ngan_sach_ky: {
        Row: {
          cap_nhat_luc: string
          chi_nhanh_id: string | null
          ghi_chu: string | null
          id: string
          loai_thu_chi_id: string
          nguoi_id: string
          so_tien: number
          thang: string
        }
        Insert: {
          cap_nhat_luc?: string
          chi_nhanh_id?: string | null
          ghi_chu?: string | null
          id?: string
          loai_thu_chi_id: string
          nguoi_id: string
          so_tien: number
          thang: string
        }
        Update: {
          cap_nhat_luc?: string
          chi_nhanh_id?: string | null
          ghi_chu?: string | null
          id?: string
          loai_thu_chi_id?: string
          nguoi_id?: string
          so_tien?: number
          thang?: string
        }
        Relationships: [
          {
            foreignKeyName: "ngan_sach_ky_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ngan_sach_ky_loai_thu_chi_id_fkey"
            columns: ["loai_thu_chi_id"]
            isOneToOne: false
            referencedRelation: "loai_thu_chi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ngan_sach_ky_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      ngay_le: {
        Row: {
          ngay: string
          nhap_dot: string | null
          ten: string
        }
        Insert: {
          ngay: string
          nhap_dot?: string | null
          ten: string
        }
        Update: {
          ngay?: string
          nhap_dot?: string | null
          ten?: string
        }
        Relationships: [
          {
            foreignKeyName: "ngay_le_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      nghi_viec: {
        Row: {
          ban_giao_xong: boolean
          bien_ban_thoa_thuan: boolean
          cam_ket_bao_mat: boolean
          duyet_luc: string | null
          hoan_tat_luc: string | null
          id: string
          khao_sat: string | null
          loai: string
          ly_do: string | null
          ly_do_duyet: string | null
          ly_do_goc: string | null
          ma_phieu: string | null
          ngay_lam_cuoi: string
          nguoi_duyet_id: string | null
          nguoi_gui_id: string | null
          nguoi_nhan_ban_giao_id: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          nhom_ly_do: string
          nop_luc: string | null
          tao_luc: string
          trang_thai: string
          trang_thai_goc: string | null
        }
        Insert: {
          ban_giao_xong?: boolean
          bien_ban_thoa_thuan?: boolean
          cam_ket_bao_mat?: boolean
          duyet_luc?: string | null
          hoan_tat_luc?: string | null
          id?: string
          khao_sat?: string | null
          loai: string
          ly_do?: string | null
          ly_do_duyet?: string | null
          ly_do_goc?: string | null
          ma_phieu?: string | null
          ngay_lam_cuoi: string
          nguoi_duyet_id?: string | null
          nguoi_gui_id?: string | null
          nguoi_nhan_ban_giao_id?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          nhom_ly_do: string
          nop_luc?: string | null
          tao_luc?: string
          trang_thai?: string
          trang_thai_goc?: string | null
        }
        Update: {
          ban_giao_xong?: boolean
          bien_ban_thoa_thuan?: boolean
          cam_ket_bao_mat?: boolean
          duyet_luc?: string | null
          hoan_tat_luc?: string | null
          id?: string
          khao_sat?: string | null
          loai?: string
          ly_do?: string | null
          ly_do_duyet?: string | null
          ly_do_goc?: string | null
          ma_phieu?: string | null
          ngay_lam_cuoi?: string
          nguoi_duyet_id?: string | null
          nguoi_gui_id?: string | null
          nguoi_nhan_ban_giao_id?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          nhom_ly_do?: string
          nop_luc?: string | null
          tao_luc?: string
          trang_thai?: string
          trang_thai_goc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nghi_viec_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nghi_viec_nguoi_gui_id_fkey"
            columns: ["nguoi_gui_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nghi_viec_nguoi_nhan_ban_giao_id_fkey"
            columns: ["nguoi_nhan_ban_giao_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nghi_viec_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nghi_viec_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      nguon_lead: {
        Row: {
          ma_lich: string[]
          hoat_dong: boolean
          id: string
          loai: string
          ma: string
          nhom: string
          ten: string
          thu_tu: number
        }
        Insert: {
          ma_lich?: string[]
          hoat_dong?: boolean
          id?: string
          loai?: string
          ma: string
          nhom?: string
          ten: string
          thu_tu?: number
        }
        Update: {
          ma_lich?: string[]
          hoat_dong?: boolean
          id?: string
          loai?: string
          ma?: string
          nhom?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      nha_cung_cap: {
        Row: {
          dia_chi: string | null
          dien_thoai: string | null
          email: string | null
          ghi_chu: string | null
          hoat_dong: boolean
          id: string
          ma: string
          ma_so_thue: string | null
          nguoi_lien_he: string | null
          so_ngay_no: number
          tao_luc: string
          ten: string
        }
        Insert: {
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          ghi_chu?: string | null
          hoat_dong?: boolean
          id?: string
          ma: string
          ma_so_thue?: string | null
          nguoi_lien_he?: string | null
          so_ngay_no?: number
          tao_luc?: string
          ten: string
        }
        Update: {
          dia_chi?: string | null
          dien_thoai?: string | null
          email?: string | null
          ghi_chu?: string | null
          hoat_dong?: boolean
          id?: string
          ma?: string
          ma_so_thue?: string | null
          nguoi_lien_he?: string | null
          so_ngay_no?: number
          tao_luc?: string
          ten?: string
        }
        Relationships: []
      }
      nhac_da_gui: {
        Row: {
          gui_luc: string
          loai: string
          ngay: string
          nhan_vien_id: string
        }
        Insert: {
          gui_luc?: string
          loai: string
          ngay: string
          nhan_vien_id: string
        }
        Update: {
          gui_luc?: string
          loai?: string
          ngay?: string
          nhan_vien_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nhac_da_gui_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      nhan_hieu: {
        Row: {
          hoat_dong: boolean
          id: string
          ma_quoc_gia: string | null
          quoc_gia: string | null
          sh_id: number | null
          tao_luc: string
          ten: string
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          ma_quoc_gia?: string | null
          quoc_gia?: string | null
          sh_id?: number | null
          tao_luc?: string
          ten: string
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          ma_quoc_gia?: string | null
          quoc_gia?: string | null
          sh_id?: number | null
          tao_luc?: string
          ten?: string
        }
        Relationships: []
      }
      nhan_vien: {
        Row: {
          nhom_hh: string | null
          anh_dai_dien: string | null
          chi_nhanh_id: string | null
          chuc_danh: string | null
          chuc_danh_tai_chinh: string | null
          dien_thoai: string | null
          don_vi: string | null
          email: string | null
          han_muc_duyet: number | null
          hien_dat_lich: boolean
          ho_ten: string
          hoat_dong: boolean
          id: string
          khung_lam_viec: string
          la_phuc_vu: boolean
          lark_open_id: string | null
          ma_lark: string | null
          ma_nv: string | null
          ngay_nghi_viec: string | null
          ngay_vao_chinh_thuc: string | null
          ngay_vao_lam: string | null
          nhap_dot: string | null
          nhom_nv: string | null
          phai_doi_mat_khau: boolean
          phong_ban_goc: string | null
          phong_ban_id: string | null
          quyen_rieng: string[] | null
          sh_id: number | null
          tao_luc: string
          tat_tieng_thong_bao: boolean
          trang_thai_lam: string
          user_id: string | null
          vai_tro: string
          vai_tro_chuyen_mon: string[]
        }
        Insert: {
          nhom_hh?: string | null
          anh_dai_dien?: string | null
          chi_nhanh_id?: string | null
          chuc_danh?: string | null
          chuc_danh_tai_chinh?: string | null
          dien_thoai?: string | null
          don_vi?: string | null
          email?: string | null
          han_muc_duyet?: number | null
          hien_dat_lich?: boolean
          ho_ten: string
          hoat_dong?: boolean
          id?: string
          khung_lam_viec?: string
          la_phuc_vu?: boolean
          lark_open_id?: string | null
          ma_lark?: string | null
          ma_nv?: string | null
          ngay_nghi_viec?: string | null
          ngay_vao_chinh_thuc?: string | null
          ngay_vao_lam?: string | null
          nhap_dot?: string | null
          nhom_nv?: string | null
          phai_doi_mat_khau?: boolean
          phong_ban_goc?: string | null
          phong_ban_id?: string | null
          quyen_rieng?: string[] | null
          sh_id?: number | null
          tao_luc?: string
          tat_tieng_thong_bao?: boolean
          trang_thai_lam?: string
          user_id?: string | null
          vai_tro: string
          vai_tro_chuyen_mon?: string[]
        }
        Update: {
          nhom_hh?: string | null
          anh_dai_dien?: string | null
          chi_nhanh_id?: string | null
          chuc_danh?: string | null
          chuc_danh_tai_chinh?: string | null
          dien_thoai?: string | null
          don_vi?: string | null
          email?: string | null
          han_muc_duyet?: number | null
          hien_dat_lich?: boolean
          ho_ten?: string
          hoat_dong?: boolean
          id?: string
          khung_lam_viec?: string
          la_phuc_vu?: boolean
          lark_open_id?: string | null
          ma_lark?: string | null
          ma_nv?: string | null
          ngay_nghi_viec?: string | null
          ngay_vao_chinh_thuc?: string | null
          ngay_vao_lam?: string | null
          nhap_dot?: string | null
          nhom_nv?: string | null
          phai_doi_mat_khau?: boolean
          phong_ban_goc?: string | null
          phong_ban_id?: string | null
          quyen_rieng?: string[] | null
          sh_id?: number | null
          tao_luc?: string
          tat_tieng_thong_bao?: boolean
          trang_thai_lam?: string
          user_id?: string | null
          vai_tro?: string
          vai_tro_chuyen_mon?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "nhan_vien_phong_ban_id_fkey"
            columns: ["phong_ban_id"]
            isOneToOne: false
            referencedRelation: "phong_ban"
            referencedColumns: ["id"]
          },
        ]
      }
      nhan_vien_chi_nhanh: {
        Row: {
          cap_nhat_luc: string
          chi_nhanh_id: string
          nguoi_sua_id: string | null
          nhan_vien_id: string
          vai_tro: string
        }
        Insert: {
          cap_nhat_luc?: string
          chi_nhanh_id: string
          nguoi_sua_id?: string | null
          nhan_vien_id: string
          vai_tro: string
        }
        Update: {
          cap_nhat_luc?: string
          chi_nhanh_id?: string
          nguoi_sua_id?: string | null
          nhan_vien_id?: string
          vai_tro?: string
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_chi_nhanh_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_chi_nhanh_nguoi_sua_id_fkey"
            columns: ["nguoi_sua_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_chi_nhanh_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      nhan_vien_ghep_lark: {
        Row: {
          ly_do: string
          ma_lark: string | null
          nhan_vien_id: string
          nhap_dot: string
          tao_luc: string
          truoc: Json
        }
        Insert: {
          ly_do: string
          ma_lark?: string | null
          nhan_vien_id: string
          nhap_dot: string
          tao_luc?: string
          truoc: Json
        }
        Update: {
          ly_do?: string
          ma_lark?: string | null
          nhan_vien_id?: string
          nhap_dot?: string
          tao_luc?: string
          truoc?: Json
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_ghep_lark_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: true
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_ghep_lark_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      nhan_vien_ho_so: {
        Row: {
          cap_nhat_boi: string | null
          cap_nhat_luc: string
          cccd: string | null
          chu_tai_khoan: string | null
          dan_toc: string | null
          dia_chi_hien_tai: string | null
          dia_chi_thuong_tru: string | null
          dien_thoai_rieng: string | null
          ghi_chu: string | null
          gioi_tinh: string | null
          hinh_thuc_nhan_luong: string | null
          ma_so_thue: string | null
          ngan_hang: string | null
          nganh: string | null
          ngay_cap_cccd: string | null
          ngay_sinh: string | null
          nguoi_than_dien_thoai: string | null
          nguoi_than_quan_he: string | null
          nguoi_than_ten: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          noi_cap_cccd: string | null
          noi_dk_bhyt: string | null
          noi_sinh: string | null
          que_quan: string | null
          quoc_tich: string | null
          so_bhxh: string | null
          so_bhyt: string | null
          so_tai_khoan: string | null
          tinh_trang_hon_nhan: string | null
          ton_giao: string | null
          trinh_do: string | null
          truong: string | null
        }
        Insert: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string
          cccd?: string | null
          chu_tai_khoan?: string | null
          dan_toc?: string | null
          dia_chi_hien_tai?: string | null
          dia_chi_thuong_tru?: string | null
          dien_thoai_rieng?: string | null
          ghi_chu?: string | null
          gioi_tinh?: string | null
          hinh_thuc_nhan_luong?: string | null
          ma_so_thue?: string | null
          ngan_hang?: string | null
          nganh?: string | null
          ngay_cap_cccd?: string | null
          ngay_sinh?: string | null
          nguoi_than_dien_thoai?: string | null
          nguoi_than_quan_he?: string | null
          nguoi_than_ten?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          noi_cap_cccd?: string | null
          noi_dk_bhyt?: string | null
          noi_sinh?: string | null
          que_quan?: string | null
          quoc_tich?: string | null
          so_bhxh?: string | null
          so_bhyt?: string | null
          so_tai_khoan?: string | null
          tinh_trang_hon_nhan?: string | null
          ton_giao?: string | null
          trinh_do?: string | null
          truong?: string | null
        }
        Update: {
          cap_nhat_boi?: string | null
          cap_nhat_luc?: string
          cccd?: string | null
          chu_tai_khoan?: string | null
          dan_toc?: string | null
          dia_chi_hien_tai?: string | null
          dia_chi_thuong_tru?: string | null
          dien_thoai_rieng?: string | null
          ghi_chu?: string | null
          gioi_tinh?: string | null
          hinh_thuc_nhan_luong?: string | null
          ma_so_thue?: string | null
          ngan_hang?: string | null
          nganh?: string | null
          ngay_cap_cccd?: string | null
          ngay_sinh?: string | null
          nguoi_than_dien_thoai?: string | null
          nguoi_than_quan_he?: string | null
          nguoi_than_ten?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          noi_cap_cccd?: string | null
          noi_dk_bhyt?: string | null
          noi_sinh?: string | null
          que_quan?: string | null
          quoc_tich?: string | null
          so_bhxh?: string | null
          so_bhyt?: string | null
          so_tai_khoan?: string | null
          tinh_trang_hon_nhan?: string | null
          ton_giao?: string | null
          trinh_do?: string | null
          truong?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_ho_so_cap_nhat_boi_fkey"
            columns: ["cap_nhat_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_ho_so_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: true
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_ho_so_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      nhan_vien_tai_lieu: {
        Row: {
          da_go: boolean
          duong_dan: string
          ghi_chu: string | null
          go_boi: string | null
          go_luc: string | null
          id: string
          kich_thuoc: number
          loai: string
          ly_do_go: string | null
          mime: string
          nhan_vien_id: string
          tai_boi: string | null
          tao_luc: string
          ten_tep: string
          trang_thai: string
        }
        Insert: {
          da_go?: boolean
          duong_dan: string
          ghi_chu?: string | null
          go_boi?: string | null
          go_luc?: string | null
          id?: string
          kich_thuoc: number
          loai: string
          ly_do_go?: string | null
          mime: string
          nhan_vien_id: string
          tai_boi?: string | null
          tao_luc?: string
          ten_tep: string
          trang_thai?: string
        }
        Update: {
          da_go?: boolean
          duong_dan?: string
          ghi_chu?: string | null
          go_boi?: string | null
          go_luc?: string | null
          id?: string
          kich_thuoc?: number
          loai?: string
          ly_do_go?: string | null
          mime?: string
          nhan_vien_id?: string
          tai_boi?: string | null
          tao_luc?: string
          ten_tep?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_tai_lieu_go_boi_fkey"
            columns: ["go_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_tai_lieu_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_tai_lieu_tai_boi_fkey"
            columns: ["tai_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      nhan_vien_tai_lieu_xem: {
        Row: {
          id: number
          luc: string
          nguoi_id: string | null
          tai_lieu_id: string
        }
        Insert: {
          id?: never
          luc?: string
          nguoi_id?: string | null
          tai_lieu_id: string
        }
        Update: {
          id?: never
          luc?: string
          nguoi_id?: string | null
          tai_lieu_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_tai_lieu_xem_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_tai_lieu_xem_tai_lieu_id_fkey"
            columns: ["tai_lieu_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien_tai_lieu"
            referencedColumns: ["id"]
          },
        ]
      }
      nhan_vien_than_nhan: {
        Row: {
          cccd: string | null
          dien_thoai: string | null
          gioi_tinh: string | null
          ho_ten: string
          id: string
          ngay_sinh: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          phu_thuoc: boolean
          quan_he: string
          tao_luc: string
        }
        Insert: {
          cccd?: string | null
          dien_thoai?: string | null
          gioi_tinh?: string | null
          ho_ten: string
          id?: string
          ngay_sinh?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          phu_thuoc?: boolean
          quan_he: string
          tao_luc?: string
        }
        Update: {
          cccd?: string | null
          dien_thoai?: string | null
          gioi_tinh?: string | null
          ho_ten?: string
          id?: string
          ngay_sinh?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          phu_thuoc?: boolean
          quan_he?: string
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "nhan_vien_than_nhan_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nhan_vien_than_nhan_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      nhap_dot: {
        Row: {
          go_luc: string | null
          ma: string
          mo_ta: string | null
          so_lieu: Json | null
          tao_luc: string
        }
        Insert: {
          go_luc?: string | null
          ma: string
          mo_ta?: string | null
          so_lieu?: Json | null
          tao_luc?: string
        }
        Update: {
          go_luc?: string | null
          ma?: string
          mo_ta?: string | null
          so_lieu?: Json | null
          tao_luc?: string
        }
        Relationships: []
      }
      nhat_ky_sua: {
        Row: {
          bang: string
          ban_ghi_id: string
          hanh_dong: string
          id: number
          ip: string | null
          luc: string
          ly_do: string | null
          nguoi_id: string | null
          sau: Json | null
          truoc: Json | null
        }
        Insert: never
        Update: never
        Relationships: []
      }
      nhat_ky_truy_cap: {
        Row: {
          chi_tiet: Json | null
          doi_tuong: string
          doi_tuong_id: string | null
          hanh_dong: string
          id: number
          luc: string
          nguoi_id: string | null
        }
        Insert: {
          chi_tiet?: Json | null
          doi_tuong: string
          doi_tuong_id?: string | null
          hanh_dong: string
          id?: never
          luc?: string
          nguoi_id?: string | null
        }
        Update: {
          chi_tiet?: Json | null
          doi_tuong?: string
          doi_tuong_id?: string | null
          hanh_dong?: string
          id?: never
          luc?: string
          nguoi_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nhat_ky_truy_cap_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      nhom_khach: {
        Row: {
          hoat_dong: boolean
          id: string
          mau: string | null
          mo_ta: string | null
          nhap_dot: string | null
          sh_id: number | null
          tao_luc: string
          ten: string
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          mau?: string | null
          mo_ta?: string | null
          nhap_dot?: string | null
          sh_id?: number | null
          tao_luc?: string
          ten: string
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          mau?: string | null
          mo_ta?: string | null
          nhap_dot?: string | null
          sh_id?: number | null
          tao_luc?: string
          ten?: string
        }
        Relationships: [
          {
            foreignKeyName: "nhom_khach_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      noi_dung_mkt: {
        Row: {
          chien_dich_id: string | null
          ghi_chu: string | null
          han: string
          hoan_thanh_luc: string | null
          id: string
          kenh: string | null
          link_bai: string | null
          loai: string
          ma: string
          ngay_dang: string | null
          nguoi_duyet_id: string | null
          nguoi_phu_trach_id: string
          so_lan_duyet: number
          tao_luc: string
          tieu_de: string
          trang_thai_duyet: string
        }
        Insert: {
          chien_dich_id?: string | null
          ghi_chu?: string | null
          han: string
          hoan_thanh_luc?: string | null
          id?: string
          kenh?: string | null
          link_bai?: string | null
          loai?: string
          ma: string
          ngay_dang?: string | null
          nguoi_duyet_id?: string | null
          nguoi_phu_trach_id: string
          so_lan_duyet?: number
          tao_luc?: string
          tieu_de: string
          trang_thai_duyet?: string
        }
        Update: {
          chien_dich_id?: string | null
          ghi_chu?: string | null
          han?: string
          hoan_thanh_luc?: string | null
          id?: string
          kenh?: string | null
          link_bai?: string | null
          loai?: string
          ma?: string
          ngay_dang?: string | null
          nguoi_duyet_id?: string | null
          nguoi_phu_trach_id?: string
          so_lan_duyet?: number
          tao_luc?: string
          tieu_de?: string
          trang_thai_duyet?: string
        }
        Relationships: [
          {
            foreignKeyName: "noi_dung_mkt_chien_dich_id_fkey"
            columns: ["chien_dich_id"]
            isOneToOne: false
            referencedRelation: "chien_dich"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "noi_dung_mkt_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "noi_dung_mkt_nguoi_phu_trach_id_fkey"
            columns: ["nguoi_phu_trach_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_muc: {
        Row: {
          hoat_dong: boolean
          id: string
          sau_ngay: number
          ten: string
          thu_tu: number
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          sau_ngay: number
          ten: string
          thu_tu?: number
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          sau_ngay?: number
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      onboarding_tien_do: {
        Row: {
          ghi_chu: string | null
          muc_id: string
          nguoi_id: string
          nhan_vien_id: string
          xong_luc: string
        }
        Insert: {
          ghi_chu?: string | null
          muc_id: string
          nguoi_id: string
          nhan_vien_id: string
          xong_luc?: string
        }
        Update: {
          ghi_chu?: string | null
          muc_id?: string
          nguoi_id?: string
          nhan_vien_id?: string
          xong_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_tien_do_muc_id_fkey"
            columns: ["muc_id"]
            isOneToOne: false
            referencedRelation: "onboarding_muc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_tien_do_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_tien_do_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      phan_ca: {
        Row: {
          ca_id: string | null
          id: string
          ngay: string
          nghi: boolean
          nhan_vien_id: string
        }
        Insert: {
          ca_id?: string | null
          id?: string
          ngay: string
          nghi?: boolean
          nhan_vien_id: string
        }
        Update: {
          ca_id?: string | null
          id?: string
          ngay?: string
          nghi?: boolean
          nhan_vien_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phan_ca_ca_id_fkey"
            columns: ["ca_id"]
            isOneToOne: false
            referencedRelation: "ca_lam"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phan_ca_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_cap: {
        Row: {
          bac_si_id: string | null
          buoi_id: string | null
          cap_boi: string | null
          cap_luc: string | null
          chi_nhanh_id: string
          chua_tru_kho: boolean
          dem_may_sau: number | null
          dem_may_truoc: number | null
          dich_vu_id: string
          doi_chieu_boi: string | null
          doi_chieu_luc: string | null
          ghi_chu: string | null
          id: string
          khach_id: string
          ktv_id: string | null
          lam_xong_luc: string | null
          lich_hen_id: string | null
          ly_do_huy: string | null
          ma: string
          nhan_boi: string | null
          nhan_luc: string | null
          sua_boi: string | null
          sua_luc: string | null
          tao_boi: string | null
          tao_luc: string
          trang_thai: string
          tru_kho_khi_xong_luc: string | null
          xac_nhan_boi: string | null
          xac_nhan_luc: string | null
        }
        Insert: {
          bac_si_id?: string | null
          buoi_id?: string | null
          cap_boi?: string | null
          cap_luc?: string | null
          chi_nhanh_id: string
          chua_tru_kho?: boolean
          dem_may_sau?: number | null
          dem_may_truoc?: number | null
          dich_vu_id: string
          doi_chieu_boi?: string | null
          doi_chieu_luc?: string | null
          ghi_chu?: string | null
          id?: string
          khach_id: string
          ktv_id?: string | null
          lam_xong_luc?: string | null
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ma: string
          nhan_boi?: string | null
          nhan_luc?: string | null
          sua_boi?: string | null
          sua_luc?: string | null
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
          tru_kho_khi_xong_luc?: string | null
          xac_nhan_boi?: string | null
          xac_nhan_luc?: string | null
        }
        Update: {
          bac_si_id?: string | null
          buoi_id?: string | null
          cap_boi?: string | null
          cap_luc?: string | null
          chi_nhanh_id?: string
          chua_tru_kho?: boolean
          dem_may_sau?: number | null
          dem_may_truoc?: number | null
          dich_vu_id?: string
          doi_chieu_boi?: string | null
          doi_chieu_luc?: string | null
          ghi_chu?: string | null
          id?: string
          khach_id?: string
          ktv_id?: string | null
          lam_xong_luc?: string | null
          lich_hen_id?: string | null
          ly_do_huy?: string | null
          ma?: string
          nhan_boi?: string | null
          nhan_luc?: string | null
          sua_boi?: string | null
          sua_luc?: string | null
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
          tru_kho_khi_xong_luc?: string | null
          xac_nhan_boi?: string | null
          xac_nhan_luc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phieu_cap_bac_si_id_fkey"
            columns: ["bac_si_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_cap_boi_fkey"
            columns: ["cap_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_doi_chieu_boi_fkey"
            columns: ["doi_chieu_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_ktv_id_fkey"
            columns: ["ktv_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_lich_hen_id_fkey"
            columns: ["lich_hen_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_nhan_boi_fkey"
            columns: ["nhan_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_cap_dong: {
        Row: {
          bac_si_xac_nhan_id: string | null
          cap_them: boolean
          co_dinh: boolean
          dinh_muc: number
          don_gia: number | null
          id: string
          ly_do_vuot: string | null
          nhom_cap: string | null
          phieu_id: string
          san_pham_id: string
          so_cap: number
          so_tra: number | null
        }
        Insert: {
          bac_si_xac_nhan_id?: string | null
          cap_them?: boolean
          co_dinh?: boolean
          dinh_muc: number
          don_gia?: number | null
          id?: string
          ly_do_vuot?: string | null
          nhom_cap?: string | null
          phieu_id: string
          san_pham_id: string
          so_cap: number
          so_tra?: number | null
        }
        Update: {
          bac_si_xac_nhan_id?: string | null
          cap_them?: boolean
          co_dinh?: boolean
          dinh_muc?: number
          don_gia?: number | null
          id?: string
          ly_do_vuot?: string | null
          nhom_cap?: string | null
          phieu_id?: string
          san_pham_id?: string
          so_cap?: number
          so_tra?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "phieu_cap_dong_bac_si_xac_nhan_id_fkey"
            columns: ["bac_si_xac_nhan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dong_phieu_id_fkey"
            columns: ["phieu_id"]
            isOneToOne: false
            referencedRelation: "phieu_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dong_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_chuyen_kho: {
        Row: {
          cach_xu_ly: string | null
          den_chi_nhanh_id: string
          ghi_chu: string | null
          gui_luc: string
          han_dung: string | null
          han_nhan: string
          id: string
          ly_do_lech: string | null
          ma: string
          nguoi_gui_id: string
          nguoi_nhan_id: string | null
          nguoi_xu_ly_id: string | null
          nhan_luc: string | null
          san_pham_id: string
          so_lo: string | null
          so_luong_gui: number
          so_luong_nhan: number | null
          trang_thai: string
          tu_chi_nhanh_id: string
        }
        Insert: {
          cach_xu_ly?: string | null
          den_chi_nhanh_id: string
          ghi_chu?: string | null
          gui_luc?: string
          han_dung?: string | null
          han_nhan?: string
          id?: string
          ly_do_lech?: string | null
          ma: string
          nguoi_gui_id: string
          nguoi_nhan_id?: string | null
          nguoi_xu_ly_id?: string | null
          nhan_luc?: string | null
          san_pham_id: string
          so_lo?: string | null
          so_luong_gui: number
          so_luong_nhan?: number | null
          trang_thai?: string
          tu_chi_nhanh_id: string
        }
        Update: {
          cach_xu_ly?: string | null
          den_chi_nhanh_id?: string
          ghi_chu?: string | null
          gui_luc?: string
          han_dung?: string | null
          han_nhan?: string
          id?: string
          ly_do_lech?: string | null
          ma?: string
          nguoi_gui_id?: string
          nguoi_nhan_id?: string | null
          nguoi_xu_ly_id?: string | null
          nhan_luc?: string | null
          san_pham_id?: string
          so_lo?: string | null
          so_luong_gui?: number
          so_luong_nhan?: number | null
          trang_thai?: string
          tu_chi_nhanh_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_chuyen_kho_den_chi_nhanh_id_fkey"
            columns: ["den_chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_chuyen_kho_nguoi_gui_id_fkey"
            columns: ["nguoi_gui_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_chuyen_kho_nguoi_nhan_id_fkey"
            columns: ["nguoi_nhan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_chuyen_kho_nguoi_xu_ly_id_fkey"
            columns: ["nguoi_xu_ly_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_chuyen_kho_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_chuyen_kho_tu_chi_nhanh_id_fkey"
            columns: ["tu_chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_hr: {
        Row: {
          chi_tiet_goc: string | null
          den_ngay: string
          duyet_luc: string | null
          id: string
          loai: string
          loai_nghi: string | null
          loi_cham_cong: string | null
          ly_do: string
          ly_do_duyet: string | null
          ma: string
          nguoi_duyet_id: string | null
          nguoi_gui_id: string
          nguoi_nhan_ban_giao_id: string | null
          nhan_vien_id: string
          nhap_dot: string | null
          qua_han_bao_truoc: boolean
          ra_dieu_chinh: string | null
          so_gio: number | null
          so_ngay: number
          tao_luc: string
          trang_thai: string
          trang_thai_goc: string | null
          tu_ngay: string
          vao_dieu_chinh: string | null
          vuot_han_muc: boolean
        }
        Insert: {
          chi_tiet_goc?: string | null
          den_ngay: string
          duyet_luc?: string | null
          id?: string
          loai: string
          loai_nghi?: string | null
          loi_cham_cong?: string | null
          ly_do: string
          ly_do_duyet?: string | null
          ma: string
          nguoi_duyet_id?: string | null
          nguoi_gui_id: string
          nguoi_nhan_ban_giao_id?: string | null
          nhan_vien_id: string
          nhap_dot?: string | null
          qua_han_bao_truoc?: boolean
          ra_dieu_chinh?: string | null
          so_gio?: number | null
          so_ngay?: number
          tao_luc?: string
          trang_thai?: string
          trang_thai_goc?: string | null
          tu_ngay: string
          vao_dieu_chinh?: string | null
          vuot_han_muc?: boolean
        }
        Update: {
          chi_tiet_goc?: string | null
          den_ngay?: string
          duyet_luc?: string | null
          id?: string
          loai?: string
          loai_nghi?: string | null
          loi_cham_cong?: string | null
          ly_do?: string
          ly_do_duyet?: string | null
          ma?: string
          nguoi_duyet_id?: string | null
          nguoi_gui_id?: string
          nguoi_nhan_ban_giao_id?: string | null
          nhan_vien_id?: string
          nhap_dot?: string | null
          qua_han_bao_truoc?: boolean
          ra_dieu_chinh?: string | null
          so_gio?: number | null
          so_ngay?: number
          tao_luc?: string
          trang_thai?: string
          trang_thai_goc?: string | null
          tu_ngay?: string
          vao_dieu_chinh?: string | null
          vuot_han_muc?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "phieu_hr_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_hr_nguoi_gui_id_fkey"
            columns: ["nguoi_gui_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_hr_nguoi_nhan_ban_giao_id_fkey"
            columns: ["nguoi_nhan_ban_giao_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_hr_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_hr_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      phieu_kiem_ke: {
        Row: {
          chi_nhanh_id: string
          duyet_luc: string | null
          ghi_chu: string | null
          id: string
          loai: string
          ly_do: string | null
          ma: string
          ngay: string
          nguoi_dem_2_id: string | null
          nguoi_duyet_id: string | null
          nguoi_lap_id: string
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          chi_nhanh_id: string
          duyet_luc?: string | null
          ghi_chu?: string | null
          id?: string
          loai?: string
          ly_do?: string | null
          ma: string
          ngay: string
          nguoi_dem_2_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_lap_id: string
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          chi_nhanh_id?: string
          duyet_luc?: string | null
          ghi_chu?: string | null
          id?: string
          loai?: string
          ly_do?: string | null
          ma?: string
          ngay?: string
          nguoi_dem_2_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_lap_id?: string
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_kiem_ke_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_kiem_ke_nguoi_dem_2_id_fkey"
            columns: ["nguoi_dem_2_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_kiem_ke_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_kiem_ke_nguoi_lap_id_fkey"
            columns: ["nguoi_lap_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_kiem_ke_dong: {
        Row: {
          ghi_chu: string | null
          han_dung: string | null
          id: string
          phieu_id: string
          san_pham_id: string
          so_lo: string | null
          ton_so: number
          ton_thuc: number | null
        }
        Insert: {
          ghi_chu?: string | null
          han_dung?: string | null
          id?: string
          phieu_id: string
          san_pham_id: string
          so_lo?: string | null
          ton_so: number
          ton_thuc?: number | null
        }
        Update: {
          ghi_chu?: string | null
          han_dung?: string | null
          id?: string
          phieu_id?: string
          san_pham_id?: string
          so_lo?: string | null
          ton_so?: number
          ton_thuc?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "phieu_kiem_ke_dong_phieu_id_fkey"
            columns: ["phieu_id"]
            isOneToOne: false
            referencedRelation: "phieu_kiem_ke"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_kiem_ke_dong_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_thu_xuat_hoa_don: {
        Row: {
          ghi_chu: string | null
          ky_hieu: string | null
          luc: string
          ngay_xuat: string
          nguoi_id: string | null
          so_hoa_don: string
          thanh_toan_id: string
        }
        Insert: {
          ghi_chu?: string | null
          ky_hieu?: string | null
          luc?: string
          ngay_xuat: string
          nguoi_id?: string | null
          so_hoa_don: string
          thanh_toan_id: string
        }
        Update: {
          ghi_chu?: string | null
          ky_hieu?: string | null
          luc?: string
          ngay_xuat?: string
          nguoi_id?: string | null
          so_hoa_don?: string
          thanh_toan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_thu_xuat_hoa_don_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_thu_xuat_hoa_don_thanh_toan_id_fkey"
            columns: ["thanh_toan_id"]
            isOneToOne: true
            referencedRelation: "thanh_toan"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_tu_van: {
        Row: {
          buoi_id: string | null
          bao_gia: number
          chi_nhanh_id: string | null
          chung_minh: string | null
          dat_van_de: string | null
          dich_vu_id: string | null
          goi_quan_tam: string | null
          id: string
          ket_qua: string
          khach_id: string
          ly_do_khong_chot: string | null
          ma: string
          ngay_hen_lai: string | null
          ngay_tu_van: string
          nguoi_ghi_id: string | null
          phan_tich: string | null
          sua_luc: string | null
          tao_luc: string
          tu_van_vien_id: string
        }
        Insert: {
          buoi_id?: string | null
          bao_gia?: number
          chi_nhanh_id?: string | null
          chung_minh?: string | null
          dat_van_de?: string | null
          dich_vu_id?: string | null
          goi_quan_tam?: string | null
          id?: string
          ket_qua?: string
          khach_id: string
          ly_do_khong_chot?: string | null
          ma: string
          ngay_hen_lai?: string | null
          ngay_tu_van?: string
          nguoi_ghi_id?: string | null
          phan_tich?: string | null
          sua_luc?: string | null
          tao_luc?: string
          tu_van_vien_id: string
        }
        Update: {
          buoi_id?: string | null
          bao_gia?: number
          chi_nhanh_id?: string | null
          chung_minh?: string | null
          dat_van_de?: string | null
          dich_vu_id?: string | null
          goi_quan_tam?: string | null
          id?: string
          ket_qua?: string
          khach_id?: string
          ly_do_khong_chot?: string | null
          ma?: string
          ngay_hen_lai?: string | null
          ngay_tu_van?: string
          nguoi_ghi_id?: string | null
          phan_tich?: string | null
          sua_luc?: string | null
          tao_luc?: string
          tu_van_vien_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_tu_van_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_tu_van_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_tu_van_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_tu_van_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_tu_van_nguoi_ghi_id_fkey"
            columns: ["nguoi_ghi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_tu_van_tu_van_vien_id_fkey"
            columns: ["tu_van_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_tu_van_nhu_cau: {
        Row: {
          id: string
          nguoi_ghi_id: string | null
          noi_dung: string
          phieu_id: string
          tao_luc: string
        }
        Insert: {
          id?: string
          nguoi_ghi_id?: string | null
          noi_dung: string
          phieu_id: string
          tao_luc?: string
        }
        Update: {
          id?: string
          nguoi_ghi_id?: string | null
          noi_dung?: string
          phieu_id?: string
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_tu_van_nhu_cau_nguoi_ghi_id_fkey"
            columns: ["nguoi_ghi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_tu_van_nhu_cau_phieu_id_fkey"
            columns: ["phieu_id"]
            isOneToOne: false
            referencedRelation: "phieu_tu_van"
            referencedColumns: ["id"]
          },
        ]
      }
      phieu_xuat_khan: {
        Row: {
          chi_nhanh_id: string
          han_dung: string | null
          han_hau_kiem: string
          hau_kiem_boi: string | null
          hau_kiem_luc: string | null
          id: string
          ket_luan: string | null
          khach_id: string | null
          ly_do_lam_sang: string
          ma: string
          nguoi_de_nghi: string | null
          nguoi_ghi_id: string
          nguoi_nhan: string | null
          nguoi_quyet_dinh_id: string
          san_pham_id: string
          so_lo: string | null
          so_luong: number
          trang_thai: string
          xuat_luc: string
        }
        Insert: {
          chi_nhanh_id: string
          han_dung?: string | null
          han_hau_kiem?: string
          hau_kiem_boi?: string | null
          hau_kiem_luc?: string | null
          id?: string
          ket_luan?: string | null
          khach_id?: string | null
          ly_do_lam_sang: string
          ma: string
          nguoi_de_nghi?: string | null
          nguoi_ghi_id: string
          nguoi_nhan?: string | null
          nguoi_quyet_dinh_id: string
          san_pham_id: string
          so_lo?: string | null
          so_luong: number
          trang_thai?: string
          xuat_luc?: string
        }
        Update: {
          chi_nhanh_id?: string
          han_dung?: string | null
          han_hau_kiem?: string
          hau_kiem_boi?: string | null
          hau_kiem_luc?: string | null
          id?: string
          ket_luan?: string | null
          khach_id?: string | null
          ly_do_lam_sang?: string
          ma?: string
          nguoi_de_nghi?: string | null
          nguoi_ghi_id?: string
          nguoi_nhan?: string | null
          nguoi_quyet_dinh_id?: string
          san_pham_id?: string
          so_lo?: string | null
          so_luong?: number
          trang_thai?: string
          xuat_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "phieu_xuat_khan_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_xuat_khan_hau_kiem_boi_fkey"
            columns: ["hau_kiem_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_xuat_khan_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_xuat_khan_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_xuat_khan_nguoi_ghi_id_fkey"
            columns: ["nguoi_ghi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_xuat_khan_nguoi_quyet_dinh_id_fkey"
            columns: ["nguoi_quyet_dinh_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_xuat_khan_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      phong_ban: {
        Row: {
          hoat_dong: boolean
          id: string
          nhap_dot: string | null
          ten: string
          thu_tu: number
          truong_phong_id: string | null
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          nhap_dot?: string | null
          ten: string
          thu_tu?: number
          truong_phong_id?: string | null
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          nhap_dot?: string | null
          ten?: string
          thu_tu?: number
          truong_phong_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phong_ban_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "phong_ban_truong_phong_id_fkey"
            columns: ["truong_phong_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      quy: {
        Row: {
          ngay_bat_dau: string | null
          chi_nhanh_id: string
          da_nhap_so_du: boolean
          hoat_dong: boolean
          id: string
          loai: string
          so_du_dau: number
          tao_luc: string
          ten: string
        }
        Insert: {
          ngay_bat_dau?: string | null
          chi_nhanh_id: string
          da_nhap_so_du?: boolean
          hoat_dong?: boolean
          id?: string
          loai: string
          so_du_dau?: number
          tao_luc?: string
          ten: string
        }
        Update: {
          ngay_bat_dau?: string | null
          chi_nhanh_id?: string
          da_nhap_so_du?: boolean
          hoat_dong?: boolean
          id?: string
          loai?: string
          so_du_dau?: number
          tao_luc?: string
          ten?: string
        }
        Relationships: [
          {
            foreignKeyName: "quy_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      quy_tac_duyet: {
        Row: {
          cap_nhat_luc: string
          id: string
          ma: string
          mo_ta: string | null
          nguong_tien: number
          ten: string
          trang_thai: string
        }
        Insert: {
          cap_nhat_luc?: string
          id?: string
          ma: string
          mo_ta?: string | null
          nguong_tien: number
          ten: string
          trang_thai?: string
        }
        Update: {
          cap_nhat_luc?: string
          id?: string
          ma?: string
          mo_ta?: string | null
          nguong_tien?: number
          ten?: string
          trang_thai?: string
        }
        Relationships: []
      }
      san_pham: {
        Row: {
          ngay_giao_hang_ncc: number
          so_ngay_canh_bao_han: number
          so_ngay_do_han: number
          ton_toi_da: number | null
          anh: string | null
          nhan_hieu: string | null
          ten_en: string | null
          mo_ta: string | null
          dung_tich: number | null
          dung_tich_dv: string | null
          uoc_tinh_1_lan: number | null
          uoc_tinh_1_lan_dv: string | null
          hinh_thuc_nhap: string
          cho_sua_gia: boolean
          noi_hien_thi: string
          vat_pct: number
          vat_loai: string | null
          chi_nhanh_ids: string[] | null
          ban_le: boolean
          bat_buoc_han_dung: boolean
          don_vi: string
          don_vi_mua: string | null
          gia_ban: number
          gia_nhap_don_vi: number | null
          he_so_quy_doi: number
          hoat_dong: boolean
          id: string
          ma: string
          ma_vach: string | null
          nhom: string | null
          nhom_cap: string | null
          sh_id: number | null
          tao_luc: string
          ten: string
          theo_doi_kho: boolean
          tieu_hao: boolean
          ton_toi_thieu: number
        }
        Insert: {
          ngay_giao_hang_ncc?: number
          so_ngay_canh_bao_han?: number
          so_ngay_do_han?: number
          ton_toi_da?: number | null
          anh?: string | null
          nhan_hieu?: string | null
          ten_en?: string | null
          mo_ta?: string | null
          dung_tich?: number | null
          dung_tich_dv?: string | null
          uoc_tinh_1_lan?: number | null
          uoc_tinh_1_lan_dv?: string | null
          hinh_thuc_nhap?: string
          cho_sua_gia?: boolean
          noi_hien_thi?: string
          vat_pct?: number
          vat_loai?: string | null
          chi_nhanh_ids?: string[] | null
          ban_le?: boolean
          bat_buoc_han_dung?: boolean
          don_vi: string
          don_vi_mua?: string | null
          gia_ban?: number
          gia_nhap_don_vi?: number | null
          he_so_quy_doi?: number
          hoat_dong?: boolean
          id?: string
          ma: string
          ma_vach?: string | null
          nhom?: string | null
          nhom_cap?: string | null
          sh_id?: number | null
          tao_luc?: string
          ten: string
          theo_doi_kho?: boolean
          tieu_hao?: boolean
          ton_toi_thieu?: number
        }
        Update: {
          ngay_giao_hang_ncc?: number
          so_ngay_canh_bao_han?: number
          so_ngay_do_han?: number
          ton_toi_da?: number | null
          anh?: string | null
          nhan_hieu?: string | null
          ten_en?: string | null
          mo_ta?: string | null
          dung_tich?: number | null
          dung_tich_dv?: string | null
          uoc_tinh_1_lan?: number | null
          uoc_tinh_1_lan_dv?: string | null
          hinh_thuc_nhap?: string
          cho_sua_gia?: boolean
          noi_hien_thi?: string
          vat_pct?: number
          vat_loai?: string | null
          chi_nhanh_ids?: string[] | null
          ban_le?: boolean
          bat_buoc_han_dung?: boolean
          don_vi?: string
          don_vi_mua?: string | null
          gia_ban?: number
          gia_nhap_don_vi?: number | null
          he_so_quy_doi?: number
          hoat_dong?: boolean
          id?: string
          ma?: string
          ma_vach?: string | null
          nhom?: string | null
          nhom_cap?: string | null
          sh_id?: number | null
          tao_luc?: string
          ten?: string
          theo_doi_kho?: boolean
          tieu_hao?: boolean
          ton_toi_thieu?: number
        }
        Relationships: []
      }
      quy_tt_ngay: {
        Row: { chi_nhanh_id: string; huong: string; loai_quy: string; ngay: string; so_tien: number }
        Insert: { chi_nhanh_id: string; huong: string; loai_quy: string; ngay: string; so_tien: number }
        Update: { chi_nhanh_id?: string; huong?: string; loai_quy?: string; ngay?: string; so_tien?: number }
        Relationships: []
      }
      so_lieu_tinh_san: {
        Row: { ham: string; ket_qua: Json; luc: string; tham_so: Json }
        Insert: { ham: string; ket_qua: Json; luc?: string; tham_so: Json }
        Update: { ham?: string; ket_qua?: Json; luc?: string; tham_so?: Json }
        Relationships: []
      }
      so_quy: {
        Row: {
          doi_tuong: string | null
          id: string
          loai: string
          loai_thu_chi_id: string | null
          ma: string
          ngay: string
          nguoi_id: string
          nguoi_nhan: string | null
          nguon: string
          nhom_chuyen: string | null
          noi_dung: string
          phieu_goc_id: string | null
          quy_id: string
          sh_cap_nhat: string | null
          sh_id: number | null
          sh_ma: string | null
          sh_nguoi_tao: string | null
          so_tien: number
          tai_khoan_id: string | null
          tao_luc: string
        }
        Insert: {
          doi_tuong?: string | null
          id?: string
          loai: string
          loai_thu_chi_id?: string | null
          ma: string
          ngay?: string
          nguoi_id: string
          nguoi_nhan?: string | null
          nguon?: string
          nhom_chuyen?: string | null
          noi_dung: string
          phieu_goc_id?: string | null
          quy_id: string
          sh_cap_nhat?: string | null
          sh_id?: number | null
          sh_ma?: string | null
          sh_nguoi_tao?: string | null
          so_tien: number
          tai_khoan_id?: string | null
          tao_luc?: string
        }
        Update: {
          doi_tuong?: string | null
          id?: string
          loai?: string
          loai_thu_chi_id?: string | null
          ma?: string
          ngay?: string
          nguoi_id?: string
          nguoi_nhan?: string | null
          nguon?: string
          nhom_chuyen?: string | null
          noi_dung?: string
          phieu_goc_id?: string | null
          quy_id?: string
          sh_cap_nhat?: string | null
          sh_id?: number | null
          sh_ma?: string | null
          sh_nguoi_tao?: string | null
          so_tien?: number
          tai_khoan_id?: string | null
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "so_quy_loai_thu_chi_id_fkey"
            columns: ["loai_thu_chi_id"]
            isOneToOne: false
            referencedRelation: "loai_thu_chi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "so_quy_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "so_quy_phieu_goc_id_fkey"
            columns: ["phieu_goc_id"]
            isOneToOne: false
            referencedRelation: "so_quy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "so_quy_quy_id_fkey"
            columns: ["quy_id"]
            isOneToOne: false
            referencedRelation: "quy"
            referencedColumns: ["id"]
          },
        ]
      }
      tai_kham_xu_ly: {
        Row: {
          cap_nhat_luc: string
          ghi_chu: string | null
          khach_id: string
          lan_cuoi: string
          nguoi_id: string | null
          nhac_id: string | null
          tao_luc: string
          trang_thai: string | null
        }
        Insert: {
          cap_nhat_luc?: string
          ghi_chu?: string | null
          khach_id: string
          lan_cuoi: string
          nguoi_id?: string | null
          nhac_id?: string | null
          tao_luc?: string
          trang_thai?: string | null
        }
        Update: {
          cap_nhat_luc?: string
          ghi_chu?: string | null
          khach_id?: string
          lan_cuoi?: string
          nguoi_id?: string | null
          nhac_id?: string | null
          tao_luc?: string
          trang_thai?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tai_kham_xu_ly_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tai_kham_xu_ly_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tai_kham_xu_ly_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tai_kham_xu_ly_nhac_id_fkey"
            columns: ["nhac_id"]
            isOneToOne: false
            referencedRelation: "khach_nhac"
            referencedColumns: ["id"]
          },
        ]
      }
      tai_khoan_ngan_hang: {
        Row: {
          chi_nhanh_id: string | null
          chu_tai_khoan: string
          dung_chuyen_khoan: boolean
          dung_quet_the: boolean
          da_nhap_so_du: boolean
          ghi_chu: string | null
          hoat_dong: boolean
          id: string
          mac_dinh: boolean
          ngan_hang: string
          ngay_bat_dau: string | null
          so_du_dau: number
          so_tai_khoan: string
          tao_luc: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          chu_tai_khoan: string
          dung_chuyen_khoan?: boolean
          dung_quet_the?: boolean
          da_nhap_so_du?: boolean
          ghi_chu?: string | null
          hoat_dong?: boolean
          id?: string
          mac_dinh?: boolean
          ngan_hang: string
          ngay_bat_dau?: string | null
          so_du_dau?: number
          so_tai_khoan: string
          tao_luc?: string
        }
        Update: {
          chi_nhanh_id?: string | null
          chu_tai_khoan?: string
          dung_chuyen_khoan?: boolean
          dung_quet_the?: boolean
          da_nhap_so_du?: boolean
          ghi_chu?: string | null
          hoat_dong?: boolean
          id?: string
          mac_dinh?: boolean
          ngan_hang?: string
          ngay_bat_dau?: string | null
          so_du_dau?: number
          so_tai_khoan?: string
          tao_luc?: string
        }
        Relationships: [
          {
            foreignKeyName: "tai_khoan_ngan_hang_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      thanh_toan: {
        Row: {
          dao_cua_id: string | null
          ghi_chu: string | null
          hoa_don_id: string
          id: string
          la_lich_su: boolean
          loai: string
          loai_vi: string | null
          ngan_hang: string | null
          ngay: string
          nguoi_id: string
          nhap_dot: string | null
          phuong_thuc: string
          so_phieu: number
          so_tien: number
          tai_khoan_id: string | null
          tao_luc: string
          the_id: string | null
        }
        Insert: {
          dao_cua_id?: string | null
          ghi_chu?: string | null
          hoa_don_id: string
          id?: string
          la_lich_su?: boolean
          loai?: string
          loai_vi?: string | null
          ngan_hang?: string | null
          ngay?: string
          nguoi_id: string
          nhap_dot?: string | null
          phuong_thuc: string
          so_phieu?: number
          so_tien: number
          tai_khoan_id?: string | null
          tao_luc?: string
          the_id?: string | null
        }
        Update: {
          dao_cua_id?: string | null
          ghi_chu?: string | null
          hoa_don_id?: string
          id?: string
          la_lich_su?: boolean
          loai?: string
          loai_vi?: string | null
          ngan_hang?: string | null
          ngay?: string
          nguoi_id?: string
          nhap_dot?: string | null
          phuong_thuc?: string
          so_phieu?: number
          so_tien?: number
          tai_khoan_id?: string | null
          tao_luc?: string
          the_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "thanh_toan_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thanh_toan_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "thanh_toan_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "thanh_toan_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thanh_toan_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "thanh_toan_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "the_khach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thanh_toan_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "v_the_khach"
            referencedColumns: ["id"]
          },
        ]
      }
      the_buoi_ke_tiep: {
        Row: {
          buoi_id: string | null
          chi_nhanh_id: string | null
          id: string
          khach_id: string
          ngay_hen: string
          nguoi_id: string | null
          nhac_id: string | null
          noi_dung: string | null
          tao_luc: string
          the_id: string
        }
        Insert: {
          buoi_id?: string | null
          chi_nhanh_id?: string | null
          id?: string
          khach_id: string
          ngay_hen: string
          nguoi_id?: string | null
          nhac_id?: string | null
          noi_dung?: string | null
          tao_luc?: string
          the_id: string
        }
        Update: {
          buoi_id?: string | null
          chi_nhanh_id?: string | null
          id?: string
          khach_id?: string
          ngay_hen?: string
          nguoi_id?: string | null
          nhac_id?: string | null
          noi_dung?: string | null
          tao_luc?: string
          the_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "the_buoi_ke_tiep_buoi_id_fkey"
            columns: ["buoi_id"]
            isOneToOne: true
            referencedRelation: "buoi_thuc_hien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_nhac_id_fkey"
            columns: ["nhac_id"]
            isOneToOne: false
            referencedRelation: "khach_nhac"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "the_khach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_buoi_ke_tiep_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "v_the_khach"
            referencedColumns: ["id"]
          },
        ]
      }
      the_khach: {
        Row: {
          cap_tay: boolean
          chi_nhanh_id: string
          ghi_chu: string | null
          gia_tri_buoi: number
          goi_id: string
          han_dung: string | null
          hoa_don_dong_id: string | null
          gia_tri_1_lan_hh: number | null
          id: string
          khach_id: string
          loai: string
          ma: string
          ngay_cap: string
          nhap_dot: string | null
          sh_id: number | null
          so_buoi_tong: number | null
          tao_luc: string
          tong_tien: number | null
          trang_thai: string
        }
        Insert: {
          cap_tay?: boolean
          chi_nhanh_id: string
          ghi_chu?: string | null
          gia_tri_buoi?: number
          goi_id: string
          han_dung?: string | null
          hoa_don_dong_id?: string | null
          gia_tri_1_lan_hh?: number | null
          id?: string
          khach_id: string
          loai: string
          ma: string
          ngay_cap?: string
          nhap_dot?: string | null
          sh_id?: number | null
          so_buoi_tong?: number | null
          tao_luc?: string
          tong_tien?: number | null
          trang_thai?: string
        }
        Update: {
          cap_tay?: boolean
          chi_nhanh_id?: string
          ghi_chu?: string | null
          gia_tri_buoi?: number
          goi_id?: string
          han_dung?: string | null
          hoa_don_dong_id?: string | null
          gia_tri_1_lan_hh?: number | null
          id?: string
          khach_id?: string
          loai?: string
          ma?: string
          ngay_cap?: string
          nhap_dot?: string | null
          sh_id?: number | null
          so_buoi_tong?: number | null
          tao_luc?: string
          tong_tien?: number | null
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "the_khach_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_goi_id_fkey"
            columns: ["goi_id"]
            isOneToOne: false
            referencedRelation: "goi_the"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_hoa_don_dong_id_fkey"
            columns: ["hoa_don_dong_id"]
            isOneToOne: false
            referencedRelation: "hoa_don_dong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_hoa_don_dong_id_fkey"
            columns: ["hoa_don_dong_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["dong_id"]
          },
          {
            foreignKeyName: "the_khach_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
        ]
      }
      the_so_cai: {
        Row: {
          buoi_id: string | null
          ghi_chu: string | null
          hoa_don_id: string | null
          id: number
          loai: string
          nguoi_id: string | null
          nhap_dot: string | null
          so_buoi: number
          so_tien: number
          tao_luc: string
          the_id: string
        }
        Insert: {
          buoi_id?: string | null
          ghi_chu?: string | null
          hoa_don_id?: string | null
          id?: never
          loai: string
          nguoi_id?: string | null
          nhap_dot?: string | null
          so_buoi?: number
          so_tien?: number
          tao_luc?: string
          the_id: string
        }
        Update: {
          buoi_id?: string | null
          ghi_chu?: string | null
          hoa_don_id?: string | null
          id?: never
          loai?: string
          nguoi_id?: string | null
          nhap_dot?: string | null
          so_buoi?: number
          so_tien?: number
          tao_luc?: string
          the_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "the_so_cai_buoi_id_fkey"
            columns: ["buoi_id"]
            isOneToOne: false
            referencedRelation: "buoi_thuc_hien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_so_cai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_so_cai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "the_so_cai_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "the_so_cai_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_so_cai_nhap_dot_fkey"
            columns: ["nhap_dot"]
            isOneToOne: false
            referencedRelation: "nhap_dot"
            referencedColumns: ["ma"]
          },
          {
            foreignKeyName: "the_so_cai_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "the_khach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_so_cai_the_id_fkey"
            columns: ["the_id"]
            isOneToOne: false
            referencedRelation: "v_the_khach"
            referencedColumns: ["id"]
          },
        ]
      }
      thong_bao_trang_thai: {
        Row: {
          cap_nhat_luc: string
          dau_van: string
          ma: string
          nhan_vien_id: string
          trang_thai: string
        }
        Insert: {
          cap_nhat_luc?: string
          dau_van: string
          ma: string
          nhan_vien_id: string
          trang_thai: string
        }
        Update: {
          cap_nhat_luc?: string
          dau_van?: string
          ma?: string
          nhan_vien_id?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "thong_bao_trang_thai_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      tin_tuyen_dung: {
        Row: {
          chi_nhanh_id: string | null
          han_nop: string | null
          id: string
          mo_ta: string | null
          so_luong_can: number
          tao_luc: string
          trang_thai: string
          vi_tri: string
          yeu_cau_id: string | null
        }
        Insert: {
          chi_nhanh_id?: string | null
          han_nop?: string | null
          id?: string
          mo_ta?: string | null
          so_luong_can?: number
          tao_luc?: string
          trang_thai?: string
          vi_tri: string
          yeu_cau_id?: string | null
        }
        Update: {
          chi_nhanh_id?: string | null
          han_nop?: string | null
          id?: string
          mo_ta?: string | null
          so_luong_can?: number
          tao_luc?: string
          trang_thai?: string
          vi_tri?: string
          yeu_cau_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tin_tuyen_dung_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tin_tuyen_dung_yeu_cau_id_fkey"
            columns: ["yeu_cau_id"]
            isOneToOne: false
            referencedRelation: "yeu_cau_tuyen_dung"
            referencedColumns: ["id"]
          },
        ]
      }
      tong_hop_hieu_suat: {
        Row: {
          chi_tiet: Json
          id: string
          ky: string
          loai: string
          noi_dung: string
          tao_luc: string
          tieu_de: string
        }
        Insert: {
          chi_tiet?: Json
          id?: string
          ky: string
          loai: string
          noi_dung: string
          tao_luc?: string
          tieu_de: string
        }
        Update: {
          chi_tiet?: Json
          id?: string
          ky?: string
          loai?: string
          noi_dung?: string
          tao_luc?: string
          tieu_de?: string
        }
        Relationships: []
      }
      ung_vien: {
        Row: {
          dien_thoai: string | null
          email: string | null
          ghi_chu: string | null
          ho_ten: string
          id: string
          ly_do_khong_dat: string | null
          ngay_nhan_ho_so: string
          ngay_nhan_viec: string | null
          ngay_phong_van: string | null
          nguon: string | null
          tao_luc: string
          tin_id: string
          trang_thai: string
        }
        Insert: {
          dien_thoai?: string | null
          email?: string | null
          ghi_chu?: string | null
          ho_ten: string
          id?: string
          ly_do_khong_dat?: string | null
          ngay_nhan_ho_so?: string
          ngay_nhan_viec?: string | null
          ngay_phong_van?: string | null
          nguon?: string | null
          tao_luc?: string
          tin_id: string
          trang_thai?: string
        }
        Update: {
          dien_thoai?: string | null
          email?: string | null
          ghi_chu?: string | null
          ho_ten?: string
          id?: string
          ly_do_khong_dat?: string | null
          ngay_nhan_ho_so?: string
          ngay_nhan_viec?: string | null
          ngay_phong_van?: string | null
          nguon?: string | null
          tao_luc?: string
          tin_id?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "ung_vien_tin_id_fkey"
            columns: ["tin_id"]
            isOneToOne: false
            referencedRelation: "tin_tuyen_dung"
            referencedColumns: ["id"]
          },
        ]
      }
      van_ban: {
        Row: {
          chi_nhanh_id: string | null
          dung_tam: boolean
          duyet_luc: string | null
          ghi_chu: string | null
          gia_tri: number | null
          hieu_luc_den: string | null
          hieu_luc_tu: string | null
          hoa_don_id: string | null
          id: string
          khach_id: string | null
          link_ban_dien_tu: string | null
          loai_id: string
          ly_do: string | null
          ma: string
          ncc_id: string | null
          ngay_ky: string | null
          nguoi_duyet_id: string | null
          nguoi_ky: string | null
          nguoi_soan_id: string
          nhan_vien_id: string | null
          phien_ban: number
          tao_luc: string
          thay_the_id: string | null
          tieu_de: string
          trang_thai: string
          vi_tri_ban_giay: string | null
        }
        Insert: {
          chi_nhanh_id?: string | null
          dung_tam?: boolean
          duyet_luc?: string | null
          ghi_chu?: string | null
          gia_tri?: number | null
          hieu_luc_den?: string | null
          hieu_luc_tu?: string | null
          hoa_don_id?: string | null
          id?: string
          khach_id?: string | null
          link_ban_dien_tu?: string | null
          loai_id: string
          ly_do?: string | null
          ma: string
          ncc_id?: string | null
          ngay_ky?: string | null
          nguoi_duyet_id?: string | null
          nguoi_ky?: string | null
          nguoi_soan_id: string
          nhan_vien_id?: string | null
          phien_ban?: number
          tao_luc?: string
          thay_the_id?: string | null
          tieu_de: string
          trang_thai?: string
          vi_tri_ban_giay?: string | null
        }
        Update: {
          chi_nhanh_id?: string | null
          dung_tam?: boolean
          duyet_luc?: string | null
          ghi_chu?: string | null
          gia_tri?: number | null
          hieu_luc_den?: string | null
          hieu_luc_tu?: string | null
          hoa_don_id?: string | null
          id?: string
          khach_id?: string | null
          link_ban_dien_tu?: string | null
          loai_id?: string
          ly_do?: string | null
          ma?: string
          ncc_id?: string | null
          ngay_ky?: string | null
          nguoi_duyet_id?: string | null
          nguoi_ky?: string | null
          nguoi_soan_id?: string
          nhan_vien_id?: string | null
          phien_ban?: number
          tao_luc?: string
          thay_the_id?: string | null
          tieu_de?: string
          trang_thai?: string
          vi_tri_ban_giay?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "van_ban_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "hoa_don"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "van_ban_hoa_don_id_fkey"
            columns: ["hoa_don_id"]
            isOneToOne: false
            referencedRelation: "v_hd_doanh_thu"
            referencedColumns: ["hoa_don_id"]
          },
          {
            foreignKeyName: "van_ban_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_loai_id_fkey"
            columns: ["loai_id"]
            isOneToOne: false
            referencedRelation: "vb_loai"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "nha_cung_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "v_cong_no_ncc"
            referencedColumns: ["ncc_id"]
          },
          {
            foreignKeyName: "van_ban_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_nguoi_soan_id_fkey"
            columns: ["nguoi_soan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_nhan_vien_id_fkey"
            columns: ["nhan_vien_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_thay_the_id_fkey"
            columns: ["thay_the_id"]
            isOneToOne: false
            referencedRelation: "van_ban"
            referencedColumns: ["id"]
          },
        ]
      }
      van_ban_nhat_ky: {
        Row: {
          ghi_chu: string | null
          hanh_dong: string
          id: number
          luc: string
          nguoi_id: string
          van_ban_id: string
        }
        Insert: {
          ghi_chu?: string | null
          hanh_dong: string
          id?: never
          luc?: string
          nguoi_id: string
          van_ban_id: string
        }
        Update: {
          ghi_chu?: string | null
          hanh_dong?: string
          id?: never
          luc?: string
          nguoi_id?: string
          van_ban_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "van_ban_nhat_ky_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "van_ban_nhat_ky_van_ban_id_fkey"
            columns: ["van_ban_id"]
            isOneToOne: false
            referencedRelation: "van_ban"
            referencedColumns: ["id"]
          },
        ]
      }
      vb_loai: {
        Row: {
          hoat_dong: boolean
          id: string
          ma: string
          nhom: string
          ten: string
          thu_tu: number
        }
        Insert: {
          hoat_dong?: boolean
          id?: string
          ma: string
          nhom: string
          ten: string
          thu_tu?: number
        }
        Update: {
          hoat_dong?: boolean
          id?: string
          ma?: string
          nhom?: string
          ten?: string
          thu_tu?: number
        }
        Relationships: []
      }
      voucher: {
        Row: {
          bi_khoa: boolean
          chi_nhanh_ids: string[] | null
          den_ngay: string
          dich_vu_ids: string[] | null
          don_toi_thieu: number
          gia_tri: number
          giam_toi_da: number | null
          gio_den: string | null
          gio_tu: string | null
          gioi_han: string
          hang_khach: string[] | null
          hien_thi_tim_kiem: string
          id: string
          khach_moi_cu: string | null
          loai_giam: string
          loai_lich_hen: string[] | null
          loai_ma: string
          mo_ta: string | null
          ngay_trong_tuan: number[] | null
          nhom_khach_ids: string[] | null
          so_lan_toi_da_khach: number | null
          so_luong: number
          sua_luc: string | null
          tao_boi: string | null
          tao_luc: string
          ten: string
          tu_ngay: string
        }
        Insert: {
          bi_khoa?: boolean
          chi_nhanh_ids?: string[] | null
          den_ngay: string
          dich_vu_ids?: string[] | null
          don_toi_thieu?: number
          gia_tri: number
          giam_toi_da?: number | null
          gio_den?: string | null
          gio_tu?: string | null
          gioi_han?: string
          hang_khach?: string[] | null
          hien_thi_tim_kiem?: string
          id?: string
          khach_moi_cu?: string | null
          loai_giam: string
          loai_lich_hen?: string[] | null
          loai_ma: string
          mo_ta?: string | null
          ngay_trong_tuan?: number[] | null
          nhom_khach_ids?: string[] | null
          so_lan_toi_da_khach?: number | null
          so_luong: number
          sua_luc?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          tu_ngay: string
        }
        Update: {
          bi_khoa?: boolean
          chi_nhanh_ids?: string[] | null
          den_ngay?: string
          dich_vu_ids?: string[] | null
          don_toi_thieu?: number
          gia_tri?: number
          giam_toi_da?: number | null
          gio_den?: string | null
          gio_tu?: string | null
          gioi_han?: string
          hang_khach?: string[] | null
          hien_thi_tim_kiem?: string
          id?: string
          khach_moi_cu?: string | null
          loai_giam?: string
          loai_lich_hen?: string[] | null
          loai_ma?: string
          mo_ta?: string | null
          ngay_trong_tuan?: number[] | null
          nhom_khach_ids?: string[] | null
          so_lan_toi_da_khach?: number | null
          so_luong?: number
          sua_luc?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          tu_ngay?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      voucher_luot_dung: {
        Row: {
          ghi_chu: string | null
          hoa_don_id: string
          id: number
          khach_id: string | null
          loai: string
          ma_id: string
          nguoi_id: string | null
          so_tien: number
          tao_luc: string
          voucher_id: string
        }
        Insert: {
          ghi_chu?: string | null
          hoa_don_id: string
          id?: never
          khach_id?: string | null
          loai: string
          ma_id: string
          nguoi_id?: string | null
          so_tien: number
          tao_luc?: string
          voucher_id: string
        }
        Update: {
          ghi_chu?: string | null
          hoa_don_id?: string
          id?: never
          khach_id?: string | null
          loai?: string
          ma_id?: string
          nguoi_id?: string | null
          so_tien?: number
          tao_luc?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_luot_dung_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voucher_luot_dung_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voucher_luot_dung_ma_id_fkey"
            columns: ["ma_id"]
            isOneToOne: false
            referencedRelation: "voucher_ma"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voucher_luot_dung_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voucher_luot_dung_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "voucher"
            referencedColumns: ["id"]
          },
        ]
      }
      voucher_ma: {
        Row: {
          id: string
          ma: string
          tao_luc: string
          voucher_id: string
        }
        Insert: {
          id?: string
          ma: string
          tao_luc?: string
          voucher_id: string
        }
        Update: {
          id?: string
          ma?: string
          tao_luc?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voucher_ma_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "voucher"
            referencedColumns: ["id"]
          },
        ]
      }
      wiki_bai: {
        Row: {
          cap_nhat_luc: string
          cong_khai: boolean
          ghim: boolean
          id: string
          nguoi_id: string
          nhom: string
          noi_dung: string
          tao_luc: string
          tieu_de: string
        }
        Insert: {
          cap_nhat_luc?: string
          cong_khai?: boolean
          ghim?: boolean
          id?: string
          nguoi_id: string
          nhom?: string
          noi_dung: string
          tao_luc?: string
          tieu_de: string
        }
        Update: {
          cap_nhat_luc?: string
          cong_khai?: boolean
          ghim?: boolean
          id?: string
          nguoi_id?: string
          nhom?: string
          noi_dung?: string
          tao_luc?: string
          tieu_de?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_bai_nguoi_id_fkey"
            columns: ["nguoi_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      xu_ly_vat_tu: {
        Row: {
          chi_nhanh_id: string
          duyet_luc: string | null
          han_dung: string | null
          id: string
          loai: string
          ly_do: string
          ly_do_tu_choi: string | null
          ma: string
          ncc_id: string | null
          nguoi_duyet_id: string | null
          nguoi_lap_id: string
          san_pham_id: string
          so_lo: string | null
          so_luong: number
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          chi_nhanh_id: string
          duyet_luc?: string | null
          han_dung?: string | null
          id?: string
          loai: string
          ly_do: string
          ly_do_tu_choi?: string | null
          ma: string
          ncc_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_lap_id: string
          san_pham_id: string
          so_lo?: string | null
          so_luong: number
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          chi_nhanh_id?: string
          duyet_luc?: string | null
          han_dung?: string | null
          id?: string
          loai?: string
          ly_do?: string
          ly_do_tu_choi?: string | null
          ma?: string
          ncc_id?: string | null
          nguoi_duyet_id?: string | null
          nguoi_lap_id?: string
          san_pham_id?: string
          so_lo?: string | null
          so_luong?: number
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: [
          {
            foreignKeyName: "xu_ly_vat_tu_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "xu_ly_vat_tu_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "nha_cung_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "xu_ly_vat_tu_ncc_id_fkey"
            columns: ["ncc_id"]
            isOneToOne: false
            referencedRelation: "v_cong_no_ncc"
            referencedColumns: ["ncc_id"]
          },
          {
            foreignKeyName: "xu_ly_vat_tu_nguoi_duyet_id_fkey"
            columns: ["nguoi_duyet_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "xu_ly_vat_tu_nguoi_lap_id_fkey"
            columns: ["nguoi_lap_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "xu_ly_vat_tu_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      yeu_cau_dat_lich: {
        Row: {
          doi_tac_id: string | null
          bat_dau: string
          chi_nhanh_id: string
          dich_vu_ids: string[]
          dien_thoai: string
          gioi_tinh: string | null
          nhan_vien_id: string | null
          so_khach: number | null
          ghi_chu: string | null
          ho_ten: string
          id: string
          ip_bam: string
          lich_id: string | null
          ly_do: string | null
          tao_luc: string
          thoi_luong_phut: number
          trang_thai: string
          xu_ly_boi: string | null
          xu_ly_luc: string | null
        }
        Insert: {
          doi_tac_id?: string | null
          bat_dau: string
          chi_nhanh_id: string
          dich_vu_ids: string[]
          dien_thoai: string
          gioi_tinh?: string | null
          nhan_vien_id?: string | null
          so_khach?: number | null
          ghi_chu?: string | null
          ho_ten: string
          id?: string
          ip_bam: string
          lich_id?: string | null
          ly_do?: string | null
          tao_luc?: string
          thoi_luong_phut: number
          trang_thai?: string
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
        }
        Update: {
          doi_tac_id?: string | null
          bat_dau?: string
          chi_nhanh_id?: string
          dich_vu_ids?: string[]
          dien_thoai?: string
          gioi_tinh?: string | null
          nhan_vien_id?: string | null
          so_khach?: number | null
          ghi_chu?: string | null
          ho_ten?: string
          id?: string
          ip_bam?: string
          lich_id?: string | null
          ly_do?: string | null
          tao_luc?: string
          thoi_luong_phut?: number
          trang_thai?: string
          xu_ly_boi?: string | null
          xu_ly_luc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "yeu_cau_dat_lich_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yeu_cau_dat_lich_lich_id_fkey"
            columns: ["lich_id"]
            isOneToOne: false
            referencedRelation: "lich_hen"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yeu_cau_dat_lich_xu_ly_boi_fkey"
            columns: ["xu_ly_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      yeu_cau_lay_anh: {
        Row: {
          id: string
          khach_id: string
          loi: string | null
          so_anh_lay: number | null
          tao_boi: string | null
          tao_luc: string
          trang_thai: string
          xong_luc: string | null
        }
        Insert: {
          id?: string
          khach_id: string
          loi?: string | null
          so_anh_lay?: number | null
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
          xong_luc?: string | null
        }
        Update: {
          id?: string
          khach_id?: string
          loi?: string | null
          so_anh_lay?: number | null
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
          xong_luc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "yeu_cau_lay_anh_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yeu_cau_lay_anh_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yeu_cau_lay_anh_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      yeu_cau_tuyen_dung: {
        Row: {
          chi_nhanh_id: string | null
          han_can_nhan_su: string | null
          id: string
          loai_tuyen: string
          ly_do_tu_choi: string | null
          ma: string
          muc_luong: string | null
          ngay_hoan_thanh: string | null
          ngay_tiep_nhan: string | null
          nguoi_tiep_nhan_id: string | null
          nguoi_yeu_cau_id: string | null
          so_luong: number
          tao_luc: string
          thay_the_cho: string | null
          trang_thai: string
          vi_tri: string
          yeu_cau_chinh: string | null
        }
        Insert: {
          chi_nhanh_id?: string | null
          han_can_nhan_su?: string | null
          id?: string
          loai_tuyen?: string
          ly_do_tu_choi?: string | null
          ma: string
          muc_luong?: string | null
          ngay_hoan_thanh?: string | null
          ngay_tiep_nhan?: string | null
          nguoi_tiep_nhan_id?: string | null
          nguoi_yeu_cau_id?: string | null
          so_luong?: number
          tao_luc?: string
          thay_the_cho?: string | null
          trang_thai?: string
          vi_tri: string
          yeu_cau_chinh?: string | null
        }
        Update: {
          chi_nhanh_id?: string | null
          han_can_nhan_su?: string | null
          id?: string
          loai_tuyen?: string
          ly_do_tu_choi?: string | null
          ma?: string
          muc_luong?: string | null
          ngay_hoan_thanh?: string | null
          ngay_tiep_nhan?: string | null
          nguoi_tiep_nhan_id?: string | null
          nguoi_yeu_cau_id?: string | null
          so_luong?: number
          tao_luc?: string
          thay_the_cho?: string | null
          trang_thai?: string
          vi_tri?: string
          yeu_cau_chinh?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "yeu_cau_tuyen_dung_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yeu_cau_tuyen_dung_nguoi_tiep_nhan_id_fkey"
            columns: ["nguoi_tiep_nhan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yeu_cau_tuyen_dung_nguoi_yeu_cau_id_fkey"
            columns: ["nguoi_yeu_cau_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_ban_giao: {
        Row: {
          ghi_chu: string | null
          id: string
          link: string | null
          luc: string
          nguoi_nop_id: string | null
          phien_ban: number
          viec_id: string
        }
        Insert: {
          ghi_chu?: string | null
          id?: string
          link?: string | null
          luc?: string
          nguoi_nop_id?: string | null
          phien_ban: number
          viec_id: string
        }
        Update: {
          ghi_chu?: string | null
          id?: string
          link?: string | null
          luc?: string
          nguoi_nop_id?: string | null
          phien_ban?: number
          viec_id?: string
        }
        Relationships: []
      }
      mkt_ban_giao_gop_y: {
        Row: {
          ban_giao_id: string
          id: number
          luc: string
          nguoi_id: string | null
          noi_dung: string
          yeu_cau_sua: boolean
        }
        Insert: {
          ban_giao_id: string
          id?: number
          luc?: string
          nguoi_id?: string | null
          noi_dung: string
          yeu_cau_sua?: boolean
        }
        Update: {
          ban_giao_id?: string
          id?: number
          luc?: string
          nguoi_id?: string | null
          noi_dung?: string
          yeu_cau_sua?: boolean
        }
        Relationships: []
      }
      mkt_bc_nhan_xet: {
        Row: {
          chien_dich_id: string | null
          den: string
          id: number
          kho_khan: string | null
          loai: string
          luc: string
          nguoi_id: string | null
          nhan_xet: string | null
          tu: string
        }
        Insert: {
          chien_dich_id?: string | null
          den: string
          id?: number
          kho_khan?: string | null
          loai: string
          luc?: string
          nguoi_id?: string | null
          nhan_xet?: string | null
          tu: string
        }
        Update: {
          chien_dich_id?: string | null
          den?: string
          id?: number
          kho_khan?: string | null
          loai?: string
          luc?: string
          nguoi_id?: string | null
          nhan_xet?: string | null
          tu?: string
        }
        Relationships: []
      }
      mkt_cd_hang_muc: {
        Row: {
          bat_dau: string | null
          chi_phi: number | null
          chi_tieu: string | null
          chien_dich_id: string
          han: string | null
          id: string
          loai: string
          owner_id: string | null
          rui_ro: string | null
          tao_boi: string | null
          tao_luc: string
          ten: string
          trong_so: number | null
        }
        Insert: {
          bat_dau?: string | null
          chi_phi?: number | null
          chi_tieu?: string | null
          chien_dich_id: string
          han?: string | null
          id?: string
          loai: string
          owner_id?: string | null
          rui_ro?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          trong_so?: number | null
        }
        Update: {
          bat_dau?: string | null
          chi_phi?: number | null
          chi_tieu?: string | null
          chien_dich_id?: string
          han?: string | null
          id?: string
          loai?: string
          owner_id?: string | null
          rui_ro?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          trong_so?: number | null
        }
        Relationships: []
      }
      mkt_ke_hoach: {
        Row: {
          chi_nhanh_id: string | null
          den: string
          dich_vu: string | null
          duyet_boi: string | null
          duyet_luc: string | null
          gui_boi: string | null
          gui_luc: string | null
          id: string
          kenh: string | null
          ky_loai: string
          ma: string
          muc_tieu: string | null
          ngan_sach_du_kien: number | null
          owner_id: string | null
          phien_ban: number
          san_luong_muc_tieu: number | null
          sao_tu_id: string | null
          sua_luc: string
          tao_boi: string | null
          tao_luc: string
          ten: string
          trang_thai: string
          tu: string
        }
        Insert: {
          chi_nhanh_id?: string | null
          den: string
          dich_vu?: string | null
          duyet_boi?: string | null
          duyet_luc?: string | null
          gui_boi?: string | null
          gui_luc?: string | null
          id?: string
          kenh?: string | null
          ky_loai: string
          ma: string
          muc_tieu?: string | null
          ngan_sach_du_kien?: number | null
          owner_id?: string | null
          phien_ban?: number
          san_luong_muc_tieu?: number | null
          sao_tu_id?: string | null
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          trang_thai?: string
          tu: string
        }
        Update: {
          chi_nhanh_id?: string | null
          den?: string
          dich_vu?: string | null
          duyet_boi?: string | null
          duyet_luc?: string | null
          gui_boi?: string | null
          gui_luc?: string | null
          id?: string
          kenh?: string | null
          ky_loai?: string
          ma?: string
          muc_tieu?: string | null
          ngan_sach_du_kien?: number | null
          owner_id?: string | null
          phien_ban?: number
          san_luong_muc_tieu?: number | null
          sao_tu_id?: string | null
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          trang_thai?: string
          tu?: string
        }
        Relationships: []
      }
      mkt_ke_hoach_dong: {
        Row: {
          chien_dich_id: string | null
          dich_vu: string | null
          don_vi: string | null
          ghi_chu: string | null
          id: string
          ke_hoach_id: string
          kenh: string | null
          loai: string
          ma: string
          ngan_sach: number | null
          ngay: string | null
          nguoi_lam_id: string | null
          so_luong: number | null
          tao_luc: string
          tieu_de: string
        }
        Insert: {
          chien_dich_id?: string | null
          dich_vu?: string | null
          don_vi?: string | null
          ghi_chu?: string | null
          id?: string
          ke_hoach_id: string
          kenh?: string | null
          loai: string
          ma: string
          ngan_sach?: number | null
          ngay?: string | null
          nguoi_lam_id?: string | null
          so_luong?: number | null
          tao_luc?: string
          tieu_de: string
        }
        Update: {
          chien_dich_id?: string | null
          dich_vu?: string | null
          don_vi?: string | null
          ghi_chu?: string | null
          id?: string
          ke_hoach_id?: string
          kenh?: string | null
          loai?: string
          ma?: string
          ngan_sach?: number | null
          ngay?: string | null
          nguoi_lam_id?: string | null
          so_luong?: number | null
          tao_luc?: string
          tieu_de?: string
        }
        Relationships: []
      }
      mkt_ke_hoach_phien_ban: {
        Row: {
          ban_chup: Json
          id: number
          ke_hoach_id: string
          luc: string
          ly_do: string
          nguoi_id: string | null
          phien_ban: number
        }
        Insert: {
          ban_chup: Json
          id?: number
          ke_hoach_id: string
          luc?: string
          ly_do: string
          nguoi_id?: string | null
          phien_ban: number
        }
        Update: {
          ban_chup?: Json
          id?: number
          ke_hoach_id?: string
          luc?: string
          ly_do?: string
          nguoi_id?: string | null
          phien_ban?: number
        }
        Relationships: []
      }
      mkt_kpi_khoa_thang: {
        Row: {
          id: number
          khoa: boolean
          luc: string
          ly_do: string | null
          nguoi_id: string | null
          thang: string
        }
        Insert: {
          id?: number
          khoa: boolean
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          thang: string
        }
        Update: {
          id?: number
          khoa?: boolean
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          thang?: string
        }
        Relationships: []
      }
      mkt_kpi_so: {
        Row: {
          chat_luong: number | null
          dao_cua_id: number | null
          do_phuc_tap: string | null
          dung_han: boolean | null
          id: number
          lan: number
          loai: string
          ly_do: string | null
          nguoi_id: string
          so_luong: number
          tao_boi: string | null
          tao_luc: string
          thang: string
          viec_goc_id: string
          viec_id: string
        }
        Insert: {
          chat_luong?: number | null
          dao_cua_id?: number | null
          do_phuc_tap?: string | null
          dung_han?: boolean | null
          id?: number
          lan: number
          loai: string
          ly_do?: string | null
          nguoi_id: string
          so_luong: number
          tao_boi?: string | null
          tao_luc?: string
          thang: string
          viec_goc_id: string
          viec_id: string
        }
        Update: {
          chat_luong?: number | null
          dao_cua_id?: number | null
          do_phuc_tap?: string | null
          dung_han?: boolean | null
          id?: number
          lan?: number
          loai?: string
          ly_do?: string | null
          nguoi_id?: string
          so_luong?: number
          tao_boi?: string | null
          tao_luc?: string
          thang?: string
          viec_goc_id?: string
          viec_id?: string
        }
        Relationships: []
      }
      mkt_kpi_thang: {
        Row: {
          chat_luong: number | null
          ghi_chu: string | null
          giao_boi: string | null
          giao_luc: string
          gio_kha_dung: number | null
          id: string
          nguoi_id: string
          san_luong: number | null
          sua_boi: string | null
          sua_luc: string
          thang: string
          trong_so_l: number | null
          trong_so_m: number | null
          trong_so_s: number | null
          trong_so_xl: number | null
          ty_le_dung_han: number | null
        }
        Insert: {
          chat_luong?: number | null
          ghi_chu?: string | null
          giao_boi?: string | null
          giao_luc?: string
          gio_kha_dung?: number | null
          id?: string
          nguoi_id: string
          san_luong?: number | null
          sua_boi?: string | null
          sua_luc?: string
          thang: string
          trong_so_l?: number | null
          trong_so_m?: number | null
          trong_so_s?: number | null
          trong_so_xl?: number | null
          ty_le_dung_han?: number | null
        }
        Update: {
          chat_luong?: number | null
          ghi_chu?: string | null
          giao_boi?: string | null
          giao_luc?: string
          gio_kha_dung?: number | null
          id?: string
          nguoi_id?: string
          san_luong?: number | null
          sua_boi?: string | null
          sua_luc?: string
          thang?: string
          trong_so_l?: number | null
          trong_so_m?: number | null
          trong_so_s?: number | null
          trong_so_xl?: number | null
          ty_le_dung_han?: number | null
        }
        Relationships: []
      }
      mkt_os_ban_giao: {
        Row: {
          ghi_chu: string | null
          gop_y: string | null
          hang_muc_id: string
          id: string
          ket_qua: string
          link: string | null
          ngay_giao: string
          nghiem_thu_boi: string | null
          nghiem_thu_luc: string | null
          nguon: string
          nhap_boi: string | null
          phien_ban: number
          so_luong: number
          so_luong_nghiem_thu: number | null
          tao_luc: string
          viec_id: string | null
        }
        Insert: {
          ghi_chu?: string | null
          gop_y?: string | null
          hang_muc_id: string
          id?: string
          ket_qua?: string
          link?: string | null
          ngay_giao: string
          nghiem_thu_boi?: string | null
          nghiem_thu_luc?: string | null
          nguon?: string
          nhap_boi?: string | null
          phien_ban: number
          so_luong: number
          so_luong_nghiem_thu?: number | null
          tao_luc?: string
          viec_id?: string | null
        }
        Update: {
          ghi_chu?: string | null
          gop_y?: string | null
          hang_muc_id?: string
          id?: string
          ket_qua?: string
          link?: string | null
          ngay_giao?: string
          nghiem_thu_boi?: string | null
          nghiem_thu_luc?: string | null
          nguon?: string
          nhap_boi?: string | null
          phien_ban?: number
          so_luong?: number
          so_luong_nghiem_thu?: number | null
          tao_luc?: string
          viec_id?: string | null
        }
        Relationships: []
      }
      mkt_os_doi_tac: {
        Row: {
          id: string
          lien_he: string | null
          loai_dich_vu: string | null
          quan_ly_id: string | null
          tao_boi: string | null
          tao_luc: string
          ten: string
          trang_thai: string
        }
        Insert: {
          id?: string
          lien_he?: string | null
          loai_dich_vu?: string | null
          quan_ly_id?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          trang_thai?: string
        }
        Update: {
          id?: string
          lien_he?: string | null
          loai_dich_vu?: string | null
          quan_ly_id?: string | null
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          trang_thai?: string
        }
        Relationships: []
      }
      mkt_os_hang_muc: {
        Row: {
          don_gia: number | null
          don_vi: string
          ghi_chu: string | null
          han: string | null
          hop_dong_id: string
          id: string
          loai: string
          so_luong_cam_ket: number
          tao_boi: string | null
          tao_luc: string
        }
        Insert: {
          don_gia?: number | null
          don_vi: string
          ghi_chu?: string | null
          han?: string | null
          hop_dong_id: string
          id?: string
          loai: string
          so_luong_cam_ket: number
          tao_boi?: string | null
          tao_luc?: string
        }
        Update: {
          don_gia?: number | null
          don_vi?: string
          ghi_chu?: string | null
          han?: string | null
          hop_dong_id?: string
          id?: string
          loai?: string
          so_luong_cam_ket?: number
          tao_boi?: string | null
          tao_luc?: string
        }
        Relationships: []
      }
      mkt_os_hop_dong: {
        Row: {
          bat_dau: string | null
          chien_dich_id: string | null
          dieu_khoan: string | null
          doi_tac_id: string
          gia_tri: number | null
          id: string
          ket_thuc: string | null
          link_file: string | null
          ma: string
          phu_trach_id: string | null
          sua_luc: string
          tao_boi: string | null
          tao_luc: string
          ten: string
          trang_thai: string
        }
        Insert: {
          bat_dau?: string | null
          chien_dich_id?: string | null
          dieu_khoan?: string | null
          doi_tac_id: string
          gia_tri?: number | null
          id?: string
          ket_thuc?: string | null
          link_file?: string | null
          ma: string
          phu_trach_id?: string | null
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          trang_thai?: string
        }
        Update: {
          bat_dau?: string | null
          chien_dich_id?: string | null
          dieu_khoan?: string | null
          doi_tac_id?: string
          gia_tri?: number | null
          id?: string
          ket_thuc?: string | null
          link_file?: string | null
          ma?: string
          phu_trach_id?: string | null
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          trang_thai?: string
        }
        Relationships: []
      }
      mkt_os_thanh_toan: {
        Row: {
          chung_tu: string | null
          de_nghi_boi: string | null
          duyet_boi: string | null
          duyet_luc: string | null
          ghi_chu: string | null
          hop_dong_id: string
          id: string
          ma: string
          ngay: string
          so_tien: number
          sua_luc: string
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          chung_tu?: string | null
          de_nghi_boi?: string | null
          duyet_boi?: string | null
          duyet_luc?: string | null
          ghi_chu?: string | null
          hop_dong_id: string
          id?: string
          ma: string
          ngay: string
          so_tien: number
          sua_luc?: string
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          chung_tu?: string | null
          de_nghi_boi?: string | null
          duyet_boi?: string | null
          duyet_luc?: string | null
          ghi_chu?: string | null
          hop_dong_id?: string
          id?: string
          ma?: string
          ngay?: string
          so_tien?: number
          sua_luc?: string
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: []
      }
      mkt_viec: {
        Row: {
          bat_buoc: boolean
          bat_dau: string | null
          brief: string | null
          cap_nghiem_thu: string
          chi_nhanh_id: string | null
          chien_dich_id: string | null
          dich_vu: string | null
          do_phuc_tap: string | null
          doi_tac_id: string | null
          don_vi: string | null
          duyet_luc: string | null
          gio_du_kien: number | null
          han: string | null
          han_goc: string | null
          hang_muc_id: string | null
          hoan_thanh_luc: string | null
          id: string
          ke_hoach_dong_id: string | null
          kenh: string | null
          loai: string
          luu_tru: boolean
          ly_do_cuoi: string | null
          ma: string
          nguoi_duyet_id: string | null
          nguoi_lam_id: string | null
          nguoi_tao_id: string | null
          noi_dung_id: string | null
          nop_luc: string | null
          so_luong: number | null
          sua_boi: string | null
          sua_luc: string
          tao_luc: string
          tieu_de: string
          trang_thai: string
          uu_tien: string
          viec_cha_id: string | null
        }
        Insert: {
          bat_buoc?: boolean
          bat_dau?: string | null
          brief?: string | null
          cap_nghiem_thu?: string
          chi_nhanh_id?: string | null
          chien_dich_id?: string | null
          dich_vu?: string | null
          do_phuc_tap?: string | null
          doi_tac_id?: string | null
          don_vi?: string | null
          duyet_luc?: string | null
          gio_du_kien?: number | null
          han?: string | null
          han_goc?: string | null
          hang_muc_id?: string | null
          hoan_thanh_luc?: string | null
          id?: string
          ke_hoach_dong_id?: string | null
          kenh?: string | null
          loai?: string
          luu_tru?: boolean
          ly_do_cuoi?: string | null
          ma: string
          nguoi_duyet_id?: string | null
          nguoi_lam_id?: string | null
          nguoi_tao_id?: string | null
          noi_dung_id?: string | null
          nop_luc?: string | null
          so_luong?: number | null
          sua_boi?: string | null
          sua_luc?: string
          tao_luc?: string
          tieu_de: string
          trang_thai?: string
          uu_tien?: string
          viec_cha_id?: string | null
        }
        Update: {
          bat_buoc?: boolean
          bat_dau?: string | null
          brief?: string | null
          cap_nghiem_thu?: string
          chi_nhanh_id?: string | null
          chien_dich_id?: string | null
          dich_vu?: string | null
          do_phuc_tap?: string | null
          doi_tac_id?: string | null
          don_vi?: string | null
          duyet_luc?: string | null
          gio_du_kien?: number | null
          han?: string | null
          han_goc?: string | null
          hang_muc_id?: string | null
          hoan_thanh_luc?: string | null
          id?: string
          ke_hoach_dong_id?: string | null
          kenh?: string | null
          loai?: string
          luu_tru?: boolean
          ly_do_cuoi?: string | null
          ma?: string
          nguoi_duyet_id?: string | null
          nguoi_lam_id?: string | null
          nguoi_tao_id?: string | null
          noi_dung_id?: string | null
          nop_luc?: string | null
          so_luong?: number | null
          sua_boi?: string | null
          sua_luc?: string
          tao_luc?: string
          tieu_de?: string
          trang_thai?: string
          uu_tien?: string
          viec_cha_id?: string | null
        }
        Relationships: []
      }
      mkt_viec_chan: {
        Row: {
          bat: boolean
          id: number
          luc: string
          ly_do: string | null
          nguoi_id: string | null
          viec_id: string
        }
        Insert: {
          bat: boolean
          id?: number
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          viec_id: string
        }
        Update: {
          bat?: boolean
          id?: number
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          viec_id?: string
        }
        Relationships: []
      }
      mkt_viec_lich_su: {
        Row: {
          den_trang_thai: string | null
          han_cu: string | null
          han_moi: string | null
          id: number
          luc: string
          ly_do: string | null
          nguoi_id: string | null
          nguoi_lam_cu: string | null
          nguoi_lam_moi: string | null
          tu_trang_thai: string | null
          viec_id: string
        }
        Insert: {
          den_trang_thai?: string | null
          han_cu?: string | null
          han_moi?: string | null
          id?: number
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          nguoi_lam_cu?: string | null
          nguoi_lam_moi?: string | null
          tu_trang_thai?: string | null
          viec_id: string
        }
        Update: {
          den_trang_thai?: string | null
          han_cu?: string | null
          han_moi?: string | null
          id?: number
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          nguoi_lam_cu?: string | null
          nguoi_lam_moi?: string | null
          tu_trang_thai?: string | null
          viec_id?: string
        }
        Relationships: []
      }
      mkt_viec_phu_thuoc: {
        Row: {
          can_truoc_id: string
          tao_luc: string
          viec_id: string
        }
        Insert: {
          can_truoc_id: string
          tao_luc?: string
          viec_id: string
        }
        Update: {
          can_truoc_id?: string
          tao_luc?: string
          viec_id?: string
        }
        Relationships: []
      }
      mkt_ns_khoan: {
        Row: {
          cam_ket: number | null
          chien_dich_id: string | null
          chung_tu: string | null
          de_xuat_boi: string | null
          doi_tac_id: string | null
          du_toan: number
          duyet_boi: string | null
          duyet_luc: string | null
          ghi_chu: string | null
          gui_luc: string | null
          hop_dong_id: string | null
          id: string
          loai_chi: string
          ly_do_cuoi: string | null
          ma: string
          ngay: string | null
          sua_luc: string
          tao_luc: string
          ten: string
          thang: string
          tien_te: string
          trang_thai: string
          tu_duyet: boolean
        }
        Insert: {
          cam_ket?: number | null
          chien_dich_id?: string | null
          chung_tu?: string | null
          de_xuat_boi?: string | null
          doi_tac_id?: string | null
          du_toan: number
          duyet_boi?: string | null
          duyet_luc?: string | null
          ghi_chu?: string | null
          gui_luc?: string | null
          hop_dong_id?: string | null
          id?: string
          loai_chi: string
          ly_do_cuoi?: string | null
          ma: string
          ngay?: string | null
          sua_luc?: string
          tao_luc?: string
          ten: string
          thang: string
          tien_te?: string
          trang_thai?: string
          tu_duyet?: boolean
        }
        Update: {
          cam_ket?: number | null
          chien_dich_id?: string | null
          chung_tu?: string | null
          de_xuat_boi?: string | null
          doi_tac_id?: string | null
          du_toan?: number
          duyet_boi?: string | null
          duyet_luc?: string | null
          ghi_chu?: string | null
          gui_luc?: string | null
          hop_dong_id?: string | null
          id?: string
          loai_chi?: string
          ly_do_cuoi?: string | null
          ma?: string
          ngay?: string | null
          sua_luc?: string
          tao_luc?: string
          ten?: string
          thang?: string
          tien_te?: string
          trang_thai?: string
          tu_duyet?: boolean
        }
        Relationships: []
      }
      mkt_ns_lich_su: {
        Row: {
          den_trang_thai: string | null
          id: number
          khoan_id: string
          luc: string
          ly_do: string | null
          nguoi_id: string | null
          sau: Json | null
          truoc: Json | null
          tu_trang_thai: string | null
        }
        Insert: {
          den_trang_thai?: string | null
          id?: number
          khoan_id: string
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          sau?: Json | null
          truoc?: Json | null
          tu_trang_thai?: string | null
        }
        Update: {
          den_trang_thai?: string | null
          id?: number
          khoan_id?: string
          luc?: string
          ly_do?: string | null
          nguoi_id?: string | null
          sau?: Json | null
          truoc?: Json | null
          tu_trang_thai?: string | null
        }
        Relationships: []
      }
      mkt_ns_chi: {
        Row: {
          chung_tu: string | null
          dao_cua_id: number | null
          ghi_chu: string | null
          id: number
          khoan_id: string
          loai: string
          luc: string
          ma: string
          ngay: string
          nguoi_id: string | null
          so_tien: number
        }
        Insert: {
          chung_tu?: string | null
          dao_cua_id?: number | null
          ghi_chu?: string | null
          id?: number
          khoan_id: string
          loai?: string
          luc?: string
          ma: string
          ngay: string
          nguoi_id?: string | null
          so_tien: number
        }
        Update: {
          chung_tu?: string | null
          dao_cua_id?: number | null
          ghi_chu?: string | null
          id?: number
          khoan_id?: string
          loai?: string
          luc?: string
          ma?: string
          ngay?: string
          nguoi_id?: string | null
          so_tien?: number
        }
        Relationships: []
      }
      mkt_tai_nguyen: {
        Row: {
          chien_dich_id: string | null
          chu_so_huu_id: string | null
          dich_vu: string | null
          duong_dan: string | null
          ghi_chu: string | null
          goc_id: string | null
          han_quyen_su_dung: string | null
          id: string
          kich_thuoc: number | null
          link: string | null
          loai: string
          ma: string
          mime: string | null
          phien_ban: number
          quyen: string
          sua_luc: string
          tao_boi: string | null
          tao_luc: string
          ten: string
          ten_tep: string | null
          the: string[]
          trang_thai: string
          tu_lieu_khach: boolean
        }
        Insert: {
          chien_dich_id?: string | null
          chu_so_huu_id?: string | null
          dich_vu?: string | null
          duong_dan?: string | null
          ghi_chu?: string | null
          goc_id?: string | null
          han_quyen_su_dung?: string | null
          id?: string
          kich_thuoc?: number | null
          link?: string | null
          loai: string
          ma: string
          mime?: string | null
          phien_ban?: number
          quyen?: string
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          ten_tep?: string | null
          the?: string[]
          trang_thai?: string
          tu_lieu_khach?: boolean
        }
        Update: {
          chien_dich_id?: string | null
          chu_so_huu_id?: string | null
          dich_vu?: string | null
          duong_dan?: string | null
          ghi_chu?: string | null
          goc_id?: string | null
          han_quyen_su_dung?: string | null
          id?: string
          kich_thuoc?: number | null
          link?: string | null
          loai?: string
          ma?: string
          mime?: string | null
          phien_ban?: number
          quyen?: string
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          ten_tep?: string | null
          the?: string[]
          trang_thai?: string
          tu_lieu_khach?: boolean
        }
        Relationships: []
      }
      mkt_tai_nguyen_tai: {
        Row: {
          id: number
          luc: string
          nguoi_id: string | null
          tai_nguyen_id: string
        }
        Insert: {
          id?: number
          luc?: string
          nguoi_id?: string | null
          tai_nguyen_id: string
        }
        Update: {
          id?: number
          luc?: string
          nguoi_id?: string | null
          tai_nguyen_id?: string
        }
        Relationships: []
      }
      mkt_sop: {
        Row: {
          id: string
          loai_viec: string | null
          ma: string
          mo_ta: string | null
          nguoi_duyet_id: string | null
          sua_luc: string
          tao_boi: string | null
          tao_luc: string
          ten: string
          trang_thai: string
        }
        Insert: {
          id?: string
          loai_viec?: string | null
          ma: string
          mo_ta?: string | null
          nguoi_duyet_id?: string | null
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten: string
          trang_thai?: string
        }
        Update: {
          id?: string
          loai_viec?: string | null
          ma?: string
          mo_ta?: string | null
          nguoi_duyet_id?: string | null
          sua_luc?: string
          tao_boi?: string | null
          tao_luc?: string
          ten?: string
          trang_thai?: string
        }
        Relationships: []
      }
      mkt_sop_phien_ban: {
        Row: {
          buoc: Json
          duyet_boi: string | null
          duyet_luc: string | null
          ghi_chu: string | null
          gui_luc: string | null
          id: string
          ly_do_cuoi: string | null
          phien_ban: number
          sop_id: string
          tao_boi: string | null
          tao_luc: string
          trang_thai: string
        }
        Insert: {
          buoc: Json
          duyet_boi?: string | null
          duyet_luc?: string | null
          ghi_chu?: string | null
          gui_luc?: string | null
          id?: string
          ly_do_cuoi?: string | null
          phien_ban: number
          sop_id: string
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
        }
        Update: {
          buoc?: Json
          duyet_boi?: string | null
          duyet_luc?: string | null
          ghi_chu?: string | null
          gui_luc?: string | null
          id?: string
          ly_do_cuoi?: string | null
          phien_ban?: number
          sop_id?: string
          tao_boi?: string | null
          tao_luc?: string
          trang_thai?: string
        }
        Relationships: []
      }
      mkt_sop_ap_dung: {
        Row: {
          id: string
          luc: string
          phien_ban_id: string
          tao_boi: string | null
          viec_goc_id: string
        }
        Insert: {
          id: string
          luc?: string
          phien_ban_id: string
          tao_boi?: string | null
          viec_goc_id: string
        }
        Update: {
          id?: string
          luc?: string
          phien_ban_id?: string
          tao_boi?: string | null
          viec_goc_id?: string
        }
        Relationships: []
      }
      mkt_de_xuat: {
        Row: {
          cap_duyet: string
          chi_phi: number | null
          chien_dich_id: string | null
          chung_tu: string | null
          duyet_boi: string | null
          duyet_luc: string | null
          gui_luc: string | null
          id: string
          ke_hoach_id: string | null
          loai: string
          ly_do: string | null
          ma: string
          nguoi_gui_id: string
          noi_dung: string | null
          ns_khoan_id: string | null
          quyet_dinh: string | null
          sua_luc: string
          tao_luc: string
          tieu_de: string
          trang_thai: string
          tu_duyet: boolean
          viec_id: string | null
        }
        Insert: {
          cap_duyet?: string
          chi_phi?: number | null
          chien_dich_id?: string | null
          chung_tu?: string | null
          duyet_boi?: string | null
          duyet_luc?: string | null
          gui_luc?: string | null
          id?: string
          ke_hoach_id?: string | null
          loai: string
          ly_do?: string | null
          ma: string
          nguoi_gui_id: string
          noi_dung?: string | null
          ns_khoan_id?: string | null
          quyet_dinh?: string | null
          sua_luc?: string
          tao_luc?: string
          tieu_de: string
          trang_thai?: string
          tu_duyet?: boolean
          viec_id?: string | null
        }
        Update: {
          cap_duyet?: string
          chi_phi?: number | null
          chien_dich_id?: string | null
          chung_tu?: string | null
          duyet_boi?: string | null
          duyet_luc?: string | null
          gui_luc?: string | null
          id?: string
          ke_hoach_id?: string | null
          loai?: string
          ly_do?: string | null
          ma?: string
          nguoi_gui_id?: string
          noi_dung?: string | null
          ns_khoan_id?: string | null
          quyet_dinh?: string | null
          sua_luc?: string
          tao_luc?: string
          tieu_de?: string
          trang_thai?: string
          tu_duyet?: boolean
          viec_id?: string | null
        }
        Relationships: []
      }
      mkt_de_xuat_lich_su: {
        Row: {
          de_xuat_id: string
          den_trang_thai: string | null
          ghi_chu: string | null
          id: number
          luc: string
          nguoi_id: string | null
          tu_trang_thai: string | null
        }
        Insert: {
          de_xuat_id: string
          den_trang_thai?: string | null
          ghi_chu?: string | null
          id?: number
          luc?: string
          nguoi_id?: string | null
          tu_trang_thai?: string | null
        }
        Update: {
          de_xuat_id?: string
          den_trang_thai?: string | null
          ghi_chu?: string | null
          id?: number
          luc?: string
          nguoi_id?: string | null
          tu_trang_thai?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      v_cong_no_ncc: {
        Row: {
          con_no: number | null
          hoat_dong: boolean | null
          ma: string | null
          ncc_id: string | null
          so_ngay_no: number | null
          ten: string | null
          thanh_toan_cuoi: string | null
          tong_hoa_don: number | null
        }
        Relationships: []
      }
      v_doanh_so_dong: {
        Row: {
          chi_nhanh_id: string | null
          doanh_so: number | null
          dong_id: string | null
          hoa_don_id: string | null
          loai: string | null
          muc_id: string | null
          ngay_hd: string | null
          so_luong: number | null
          ten: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      v_hd_doanh_thu: {
        Row: {
          chi_nhanh_id: string | null
          hoa_don_id: string | null
          ngay_hd: string | null
          tong_don: number | null
          tru_the: number | null
        }
        Insert: {
          chi_nhanh_id?: string | null
          hoa_don_id?: string | null
          ngay_hd?: string | null
          tong_don?: number | null
          tru_the?: never
        }
        Update: {
          chi_nhanh_id?: string | null
          hoa_don_id?: string | null
          ngay_hd?: string | null
          tong_don?: number | null
          tru_the?: never
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
        ]
      }
      v_hoa_don_loc: {
        Row: {
          chi_nhanh_id: string | null
          chot_luc: string | null
          con_no: number | null
          da_thu: number | null
          dung_the_lan: boolean | null
          ghi_chu: string | null
          giam_diem: number | null
          giam_gia_don: number | null
          giam_voucher: number | null
          hinh_thuc: string[] | null
          id: string | null
          khach_id: string | null
          ke_toan_xac_nhan_luc: string | null
          la_lich_su: boolean | null
          la_so_du_dau: boolean | null
          ly_do_huy: string | null
          ma: string | null
          mua_the_lan: boolean | null
          mua_the_tien: boolean | null
          ngay_hd: string | null
          nguoi_lap_id: string | null
          nv_ban: string[] | null
          nv_phuc_vu: string[] | null
          nv_tu_van: string[] | null
          phu_phi: number | null
          sh_ma: string | null
          tao_luc: string | null
          thu_ngan_ten: string | null
          tien_tru_the: number | null
          tip: number | null
          tong_hang: number | null
          tong_phai_thu: number | null
          trang_thai: string | null
          vat_hd_ky_hieu: string | null
          vat_hd_luc: string | null
          vat_hd_so: string | null
          vat_pct: number | null
          vat_tien: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hoa_don_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoa_don_nguoi_lap_id_fkey"
            columns: ["nguoi_lap_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      v_khach_hang: {
        Row: {
          cap_nhat_luc: string | null
          chi_12_thang: number | null
          chi_nhanh_id: string | null
          danh_dau_mat: boolean | null
          dia_chi: string | null
          diem_goc: number | null
          dien_thoai: string | null
          dong_y_dung_hinh: boolean | null
          dong_y_dung_hinh_luc: string | null
          email: string | null
          ghi_chu: string | null
          gioi_tinh: string | null
          hang: string | null
          hang_goc: string | null
          ho_ten: string | null
          id: string | null
          lan_den_cuoi: string | null
          ma: string | null
          ngay_sinh: string | null
          nguoi_gioi_thieu_id: string | null
          nguoi_phu_trach_id: string | null
          nguon: string | null
          nguon_chi_tiet: string | null
          sh_id: number | null
          so_lan_den_goc: number | null
          so_the_dang_dung: number | null
          tao_boi: string | null
          tao_luc: string | null
          tong_chi_goc: number | null
          trang_thai: string | null
          zalo: string | null
        }
        Relationships: [
          {
            foreignKeyName: "khach_hang_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_hang_goc_fkey"
            columns: ["hang_goc"]
            isOneToOne: false
            referencedRelation: "hang_khach"
            referencedColumns: ["ten"]
          },
          {
            foreignKeyName: "khach_hang_nguoi_gioi_thieu_id_fkey"
            columns: ["nguoi_gioi_thieu_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_nguoi_gioi_thieu_id_fkey"
            columns: ["nguoi_gioi_thieu_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_nguoi_phu_trach_id_fkey"
            columns: ["nguoi_phu_trach_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khach_hang_tao_boi_fkey"
            columns: ["tao_boi"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      v_phieu_cap_lech: {
        Row: {
          bac_si_id: string | null
          bac_si_xac_nhan_id: string | null
          chi_nhanh_id: string | null
          dich_vu_id: string | null
          dinh_muc: number | null
          dong_id: string | null
          dung_that: number | null
          gia_tri_dung: number | null
          ktv_id: string | null
          lam_xong_luc: string | null
          lech_pct: number | null
          ly_do_vuot: string | null
          ma_phieu: string | null
          nhom_cap: string | null
          phieu_id: string | null
          san_pham_id: string | null
          so_cap: number | null
          so_tra: number | null
          ten_vat_tu: string | null
          trang_thai: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phieu_cap_bac_si_id_fkey"
            columns: ["bac_si_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dich_vu_id_fkey"
            columns: ["dich_vu_id"]
            isOneToOne: false
            referencedRelation: "dich_vu"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dong_bac_si_xac_nhan_id_fkey"
            columns: ["bac_si_xac_nhan_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dong_phieu_id_fkey"
            columns: ["phieu_id"]
            isOneToOne: false
            referencedRelation: "phieu_cap"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_dong_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phieu_cap_ktv_id_fkey"
            columns: ["ktv_id"]
            isOneToOne: false
            referencedRelation: "nhan_vien"
            referencedColumns: ["id"]
          },
        ]
      }
      v_so_quy: {
        Row: {
          bien_dong: number | null
          chi_nhanh_id: string | null
          da_dao: boolean | null
          doi_tuong: string | null
          id: string | null
          khach_id: string | null
          khach_ten: string | null
          loai: string | null
          loai_quy: string | null
          loai_thu_chi: string | null
          ma: string | null
          ngay: string | null
          nguoi_id: string | null
          nguoi_nhan: string | null
          ngan_hang: string | null
          nguoi_ten: string | null
          nguon: string | null
          noi_dung: string | null
          phieu_goc_id: string | null
          quy_id: string | null
          sh_id: number | null
          so_tien: number | null
          tai_khoan_id: string | null
          sua_duoc: boolean | null
          tao_luc: string | null
        }
        Relationships: []
      }
      khach_tuong_tac_cuoi: {
        Row: {
          khach_id: string | null
          tt_luc: string | null
        }
        Relationships: []
      }
      v_the_khach: {
        Row: {
          cap_tay: boolean | null
          chi_nhanh_id: string | null
          ghi_chu: string | null
          gia_tri_buoi: number | null
          goi_id: string | null
          han_dung: string | null
          hoa_don_dong_id: string | null
          id: string | null
          khach_id: string | null
          loai: string | null
          ma: string | null
          ngay_cap: string | null
          sh_id: number | null
          so_buoi_con: number | null
          so_buoi_tong: number | null
          so_du_tien: number | null
          tao_luc: string | null
          tinh_trang: string | null
          tong_tien: number | null
          trang_thai: string | null
        }
        Relationships: [
          {
            foreignKeyName: "the_khach_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_goi_id_fkey"
            columns: ["goi_id"]
            isOneToOne: false
            referencedRelation: "goi_the"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_hoa_don_dong_id_fkey"
            columns: ["hoa_don_dong_id"]
            isOneToOne: false
            referencedRelation: "hoa_don_dong"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_hoa_don_dong_id_fkey"
            columns: ["hoa_don_dong_id"]
            isOneToOne: false
            referencedRelation: "v_doanh_so_dong"
            referencedColumns: ["dong_id"]
          },
          {
            foreignKeyName: "the_khach_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "khach_hang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "the_khach_khach_id_fkey"
            columns: ["khach_id"]
            isOneToOne: false
            referencedRelation: "v_khach_hang"
            referencedColumns: ["id"]
          },
        ]
      }
      v_ton_kho_noi_bo: {
        Row: { cap_nhat_luc: string | null; chi_nhanh_id: string | null; san_pham_id: string | null; ton: number | null }
        Relationships: []
      }
      v_ton_hien_tai: {
        Row: { chi_nhanh_id: string | null; san_pham_id: string | null; so_ngay_du_dung: number | null; ton: number | null; ton_toi_da: number | null; ton_toi_thieu: number | null; xuat_bq_14n: number | null }
        Relationships: []
      }
      v_ton_kho: {
        Row: {
          chi_nhanh_id: string | null
          don_vi: string | null
          duoi_muc_toi_thieu: boolean | null
          ma: string | null
          nhom_cap: string | null
          san_pham_id: string | null
          ten: string | null
          ton: number | null
          ton_toi_thieu: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kho_so_cai_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_so_cai_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
      v_lead_ds: {
        Row: {
          cap_nhat_luc: string | null
          chi_nhanh_id: string | null
          chien_dich_id: string | null
          dich_vu_quan_tam: string | null
          doi_tac_id: string | null
          dong_luc: string | null
          email: string | null
          gia_tri_du_kien: number | null
          giai_doan_id: string | null
          giai_doan_luc: string | null
          ho_ten: string | null
          ho_tro_ids: string[] | null
          id: string | null
          ket_qua: string | null
          khach_id: string | null
          link_id: string | null
          ly_do: string | null
          ly_do_thua_id: string | null
          ma: string | null
          nguon_id: string | null
          nhac_som_nhat: string | null
          nhu_cau: string | null
          owner_id: string | null
          owner_xac_nhan_luc: string | null
          sdt: string | null
          so_nhac_cho: number | null
          so_tac_vu_mo: number | null
          so_tep: number | null
          sua_boi: string | null
          tao_boi: string | null
          tao_luc: string | null
          thoi_diem_phat_sinh: string | null
          trang_thai_lien_he: string | null
          trang_thai_phan_bo: string | null
          ad_id: string | null
          lien_he_dau_luc: string | null
          loai_co_hoi: string | null
          ma_ngoai: string | null
          so_lan_lien_he: number | null
          the_nguon: string[] | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Relationships: []
      }
      v_ton_lo: {
        Row: {
          chi_nhanh_id: string | null
          con_lai: number | null
          han_dung: string | null
          nhap: number | null
          san_pham_id: string | null
          so_lo: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kho_so_cai_chi_nhanh_id_fkey"
            columns: ["chi_nhanh_id"]
            isOneToOne: false
            referencedRelation: "chi_nhanh"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kho_so_cai_san_pham_id_fkey"
            columns: ["san_pham_id"]
            isOneToOne: false
            referencedRelation: "san_pham"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      mkt_nghiem_thu: {
        Args: { p_dong: Json; p_nguoi: string; p_viec: string }
        Returns: number
      }
      mkt_sop_duyet: {
        Args: { p_nguoi: string; p_phien_ban: string }
        Returns: undefined
      }
      mkt_tao_viec_tu_sop: {
        Args: { p_khoa: string; p_nguoi: string; p_phien_ban: string; p_viec: Json }
        Returns: string
      }
      mkt_mo_lai_nghiem_thu: {
        Args: { p_dong: Json; p_ly_do: string; p_nguoi: string; p_viec: string }
        Returns: number
      }
      bc_pheu_lead: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          chien_dich_id: string | null
          da_den: boolean
          da_lien_he: boolean
          da_mua: boolean
          dat_lich: boolean
          doanh_thu: number
          giai_doan: string
          ket_qua: string
          la_khach_cu: boolean
          lead_id: string
          nguon_id: string
          owner_id: string | null
          phat_sinh: string
          phut_phan_hoi: number | null
          so_lan_lien_he: number
        }[]
      }
      cong_no_canh_bao: {
        Args: { p_cn?: string }
        Returns: Json
      }
      cong_no_canh_bao_khach: {
        Args: { p_khach: string[] }
        Returns: Json
      }
      cong_no_coc_nguon: {
        Args: { p_cn?: string }
        Returns: Json
      }
      cong_no_danh_gia: {
        Args: { p_ids: string[] }
        Returns: {
          buoi_cuoi: string | null
          chua_thay_the: string | null
          co_the: boolean
          dung_goc: number
          hd_cuoi: string | null
          hoa_don_id: string
          the_thu_hoi_het: boolean
          the_txt: string | null
          tong_dong: number
        }[]
      }
      cong_no_chi_tiet: {
        Args: { p_cn?: string; p_den?: string; p_khach: string; p_tu?: string }
        Returns: Json
      }
      no_den_han: {
        Args: { p_cn?: string; p_moc?: number }
        Returns: {
          hoa_don_id: string; ma: string; khach_id: string | null; chi_nhanh_id: string | null; ngay_hd: string; con_no: number; hen_tra: string | null
          moc: string; den_han: boolean; qua_ngay: number; phu_trach_id: string | null; nguon: string | null
        }[]
      }
      tao_nhac_no_tuan: {
        Args: { p_chay_kho?: boolean; p_moc?: number }
        Returns: Json
      }
      lap_tra_gop: { Args: { p_hoa_don: string; p_ky: Json; p_nguoi: string; p_ghi_chu?: string | null }; Returns: string }
      huy_tra_gop: { Args: { p_lich: string; p_nguoi: string; p_ly_do: string }; Returns: undefined }
      tra_gop_no_hd: { Args: { p_hoa_don: string }; Returns: { con_no: number; da_thu: number; da_xoa: number }[] }
      tra_gop_tinh: {
        Args: { p_cn?: string; p_khach?: string }
        Returns: {
          lich_id: string; hoa_don_id: string; ma: string; khach_id: string; chi_nhanh_id: string; ngay_hd: string; so_ky: number; tao_luc: string
          no_lap: number; thu_them: number; xoa_them: number; no_nay: number; lech: boolean
          ky: number; den_han: string; so_tien: number; da_tra: number; con_lai: number; trang_thai: string
        }[]
      }
      tao_nhac_tra_gop: { Args: { p_chay_kho?: boolean; p_truoc?: number }; Returns: Json }
      cong_no_tong_hop: {
        Args: { p_cn?: string; p_den?: string; p_tu?: string }
        Returns: Json
      }
      ds_ngoai_le_mkt: {
        Args: { p_cn?: string; p_ngay?: number }
        Returns: Json
      }
      ctv_che_ten: { Args: { p: string }; Returns: string }
      ctv_che_sdt: { Args: { p: string }; Returns: string }
      ctv_ma_tao: {
        Args: { p_muc_dich: string; p_sdt: string; p_email: string | null; p_ma_bam: string; p_ip_bam: string | null; p_du_lieu?: Json; p_dt?: string | null }
        Returns: Json
      }
      ctv_ma_thu: {
        Args: { p_muc_dich: string; p_sdt: string }
        Returns: { id: string; ma_bam: string; doi_tac_id: string | null; email: string | null; du_lieu: Json }[]
      }
      ctv_ma_dung: { Args: { p_id: string }; Returns: boolean }
      ctv_tu_dang_ky: { Args: { p_ma_id: string }; Returns: Json }
      ctv_thu_xep: { Args: { p_dt: string; p_loai: string; p_du_lieu: Json; p_khoa?: string | null }; Returns: undefined }
      ctv_thu_tong_hop: { Args: { p_ngay: string }; Returns: number }
      ctv_don_ma_cu: { Args: never; Returns: number }
      rut_hh_tao_chung: {
        Args: { p_dt: string; p_so_tien: number; p_hinh_thuc: string; p_ngan_hang: string; p_so_tk: string; p_ten_chu_tk: string; p_ghi_chu: string; p_nguoi: string | null; p_cong: boolean }
        Returns: string
      }
      rut_hh_tao_ctv: {
        Args: { p_dt: string; p_so_tien: number; p_hinh_thuc: string; p_ngan_hang: string | null; p_so_tk: string | null; p_ten_chu_tk: string | null; p_ghi_chu: string | null }
        Returns: string
      }
      ctv_khieu_nai_gui: { Args: { p_dt: string; p_tu: string; p_den: string; p_ma_hd: string | null; p_noi_dung: string }; Returns: string }
      ctv_khieu_nai_xu_ly: { Args: { p_id: string; p_nguoi: string; p_trang_thai: string; p_phan_hoi: string }; Returns: undefined }
      ctv_tong_quan: {
        Args: { p_dt: string; p_tu: string; p_den: string }
        Returns: { hoa_hong: number; doanh_so: number; so_dat_hen: number; so_da_den: number; luot_quet: number; tong_hh: number; da_chi: number; dang_cho: number; kha_dung: number }[]
      }
      ctv_da_gioi_thieu: {
        Args: { p_dt: string; p_tu: string; p_den: string; p_loc?: string }
        Returns: { khoa: string; ngay: string; ten_che: string; sdt_che: string; tinh_trang: string; co_hoa_don: boolean; hoa_hong: number; da_tra: number; tt_thanh_toan: string }[]
      }
      ctv_doi_soat: {
        Args: { p_dt: string; p_tu: string; p_den: string }
        Returns: { ngay_hd: string; ngay_ghi: string; ma_hd: string | null; ten_che: string; loai: string; doanh_so: number; ty_le: string; hoa_hong: number }[]
      }
      bc_nguon_gioi_thieu: {
        Args: { p_tu: string; p_den: string; p_cn?: string }
        Returns: { doi_tac_id: string; so_khach: number; so_don: number; doanh_thu: number; hoa_hong: number; tong_hh: number; da_chi: number; dang_cho: number; chua_thanh_toan: number; so_lich: number; luot_ghe: number; so_lead: number; so_khach_gan: number }[]
      }
      rut_hh_da_chi: {
        Args: { p_id: string; p_nguoi: string; p_quy: string; p_bo_qua_kiem?: boolean }
        Returns: string
      }
      rut_hh_tu_choi: {
        Args: { p_id: string; p_nguoi: string; p_ly_do: string }
        Returns: undefined
      }
      rut_hh_duyet: {
        Args: { p_id: string; p_nguoi: string }
        Returns: undefined
      }
      rut_hh_tao: {
        Args: { p_dt: string; p_so_tien: number; p_hinh_thuc: string; p_ngan_hang: string | null; p_so_tk: string | null; p_ten_chu_tk: string | null; p_ghi_chu: string | null; p_nguoi: string }
        Returns: string
      }
      so_du_hh_gt: {
        Args: { p_dt: string }
        Returns: { tong_hh: number; da_chi: number; dang_cho: number; kha_dung: number }[]
      }
      ghi_nguoi_buoi: {
        Args: { p_buoi: string; p_de_xuat: string; p_nguoi: string; p_nv: string[]; p_tinh_trang: string; p_tu_van: string[] }
        Returns: string
      }
      ghi_but_toan_hh_gt: {
        Args: { p_hd: string }
        Returns: number
      }
      dong_bo_but_toan_hh_gt: {
        Args: never
        Returns: number
      }
      doi_tac_theo_ref: {
        Args: { p_ref: string; p_luc?: string }
        Returns: string
      }
      ghi_luot_ghe_ref: {
        Args: { p_ref: string; p_ip_bam: string }
        Returns: Json
      }
      chuan_don_vi: { Args: { p: string }; Returns: string }
      hoa_don_da_khoa: { Args: { p_hoa_don_id: string }; Returns: boolean }
      so_gio_khoa_hoa_don: { Args: never; Returns: number }
      bao_cao_sang_tinh: {
        Args: { p_cn?: string; p_ngay?: string }
        Returns: Json
      }
      bc_ban_san_pham: {
        Args: {
          p_cn?: string
          p_den: string
          p_so?: number
          p_tim?: string
          p_tong?: boolean
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          doanh_thu: number
          gia_1sp: number
          gia_sau: number
          gia_von: number
          hoa_don_id: string
          khoa: string
          loi_nhuan: number
          ma: string
          ma_hd: string
          san_pham_id: string
          so_luong: number
          ten: string
          thoi_gian: string
          tong_doanh_thu: number
          tong_dong: number
          tong_nhap: number
          tong_dt_co_von: number
        }[]
      }
      bc_cham_diem_nv: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: { diem_tb: number; nhan_vien_id: string; so_luot: number }[]
      }
      bc_cac_lan_tra_no: {
        Args: {
          p_cn?: string
          p_den: string
          p_so?: number
          p_tim?: string
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          chi_nhanh: string
          dien_thoai: string
          hoa_don_id: string
          khach: string
          khach_id: string
          ma_hd: string
          ngay: string
          nguoi_thu: string
          so_phieu: number
          phuong_thuc: string
          so_tien: number
          thanh_toan_id: string
          tong_dong: number
          tong_hd: number
          thu_luc: string | null
          tong_tien: number
        }[]
      }
      bc_chi_phi_dich_vu: {
        Args: {
          p_cn?: string
          p_den: string
          p_dv?: string
          p_nv?: string
          p_so?: number
          p_tim?: string
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          chi_nhanh: string
          chi_nhanh_id: string
          chi_phi: number
          ma: string
          san_pham_id: string
          so_lan: number
          so_luong: number
          ten: string
          tong_chi_phi: number
          tong_dong: number
        }[]
      }
      bc_chi_phi_dich_vu_ct: {
        Args: {
          p_cn: string
          p_den: string
          p_dv?: string
          p_nv?: string
          p_sp: string
          p_tu: string
        }
        Returns: {
          chi_phi: number
          dich_vu: string
          ma: string
          ngay: string
          nguoi_lam: string
          phieu_id: string
          so_luong: number
        }[]
      }
      bc_dat_lich_khung_gio: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: { gio: number; hoan_thanh: number; huy: number; so_lich: number }[]
      }
      bc_dat_lich: {
        Args: { p_cn?: string; p_den: string; p_nhom?: string; p_tu: string }
        Returns: {
          chieu: string
          chua_den: number
          hoan_thanh: number
          huy: number
          khoa: string
          khong_den: number
          nhan: string
          so_lich: number
        }[]
      }
      bc_doanh_thu_co_cau: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          ban_moi: number
          dat_coc: number
          dich_vu: number
          dv_le: number
          khac: number
          my_pham: number
          the_lieu_trinh: number
          the_tien: number
          thu_no: number
          thu_no_trong_ky: number
          thuc_thu: number
        }[]
      }
      bc_doanh_thu_chi_so: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          ban_moi: number
          ck_ban: number
          ck_no: number
          no_moi_chua_thu: number
          qt_ban: number
          qt_no: number
          so_don: number
          so_voucher: number
          thu_no: number
          thu_no_ngoai_ky: number
          thu_no_trong_ky: number
          tip: number
          tm_ban: number
          tm_no: number
          tru_the_tien: number
          tru_voucher: number
          vat: number
        }[]
      }
      ghi_vat_bo_sung: {
        Args: {
          p_chenh: number
          p_cn: string
          p_hoa_don: string
          p_ky_hieu: string
          p_ly_do: string
          p_nguoi: string
          p_so_ct: string
        }
        Returns: string
      }
      hddt_huy: {
        Args: { p_cn: string; p_id: string; p_ly_do: string; p_nguoi: string }
        Returns: undefined
      }
      hddt_xuat: {
        Args: { p_cn: string; p_hoa_don: string; p_ngay: string; p_noi_dung: Json; p_nguoi: string }
        Returns: { id: string; ky_hieu: string; mau_so: string; so: number }[]
      }
      bc_tong_khoan_chi: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: { ngan_hang: number; tien_mat: number; tong: number }[]
      }
      quy_ngan_hang_tach: {
        Args: { p_cn: string[]; p_den: string; p_tu: string }
        Returns: {
          hoan: number
          loai_vi: string
          ngan_hang: string
          phuong_thuc: string
          thu: number
        }[]
      }
      bc_cod_ngay: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          cod_moi: number
          cod_no_cu: number
          ngay: string
        }[]
      }
      chot_ca_thu_ngan: {
        Args: { p_ca: string; p_ghi_chu?: string; p_nguoi_nhan?: string; p_nv: string; p_tien_dem: number }
        Returns: Database["public"]["Tables"]["ca_thu_ngan"]["Row"]
      }
      chot_ho_ca_thu_ngan: {
        Args: { p_ca: string; p_ghi_chu: string; p_nguoi: string; p_tien_dem: number }
        Returns: Database["public"]["Tables"]["ca_thu_ngan"]["Row"]
      }
      mo_ca_thu_ngan: {
        Args: { p_cn: string; p_ghi_chu?: string; p_nv: string; p_tien_dau_ca: number }
        Returns: string
      }
      so_he_thong_ca: {
        Args: { p_cn: string; p_den: string; p_nv: string; p_tu: string }
        Returns: {
          chuyen_khoan: number
          hoan_khac: number
          hoan_tien_mat: number
          quet_the: number
          ship_cod: number
          so_giao_dich: number
          tien_mat: number
          vi_dien_tu: number
        }[]
      }
      bc_doanh_thu_ngay_vi: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          grab: number
          momo: number
          ngay: string
          shopee: number
          ship_cod: number
          vi_khac: number
          vnpay: number
        }[]
      }
      lich_su_no_hoa_don: {
        Args: { p_id: string }
        Returns: {
          da_huy: boolean
          la_cuoi: boolean
          loai: string
          loai_vi: string
          ly_do: string
          ngan_hang: string
          ngay: string
          nguoi_id: string
          phuong_thuc: string
          ref: string
          so_phieu: number
          so_tien: number
          tao_luc: string
        }[]
      }
      dieu_chinh_no: {
        Args: { p_id: string; p_ly_do: string; p_no_moi: number; p_nguoi: string }
        Returns: number
      }
      huy_lan_tra_no: {
        Args: { p_id: string; p_ly_do?: string; p_nguoi: string; p_ref: string }
        Returns: undefined
      }
      mo_lai_hoa_don: {
        Args: { p_id: string; p_ly_do: string; p_nguoi: string }
        Returns: undefined
      }
      bo_sua_hoa_don: {
        Args: { p_id: string; p_nguoi: string }
        Returns: Json
      }
      bc_doanh_thu_ngay: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chuyen_khoan: number
          doanh_thu: number
          doanh_thu_buoi: number
          ngay: string
          no_moi: number
          quet_the: number
          so_buoi: number
          so_don: number
          thu_don_moi: number
          thu_no_cu: number
          thuc_thu: number
          tien_mat: number
          tru_the_tien: number
        }[]
      }
      bc_doi_soat_san_pham: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chenh_lech: number
          doanh_thu: number
          don_vi: string
          gia_von: number
          ma: string
          san_pham_id: string
          sl_ban: number
          sl_huy: number
          sl_xuat_kho: number
          ten: string
        }[]
      }
      bc_dung_dich_vu: {
        Args: { p_cn?: string; p_den: string; p_nhom?: string; p_tu: string }
        Returns: {
          chieu: string
          doanh_so: number
          gia_tri_the: number
          khoa: string
          luot_the: number
          luot_tien: number
          nhan: string
        }[]
      }
      kpi_ds_nguoi_thang: {
        Args: { p_cn: string; p_den: string; p_nam: number }
        Returns: { doanh_so: number; nhan_vien_id: string | null; thang: number }[]
      }
      kpi_ds_theo_ngay: {
        Args: { p_cn: string; p_den: string; p_tu: string }
        Returns: { doanh_so: number; ngay: string }[]
      }
      kpi_thu_theo_gio: {
        Args: { p_cn: string; p_ngay: string }
        Returns: { gio: number; nhan_vien_id: string | null; so_tien: number }[]
      }
      kpi_ty_trong_gio: {
        Args: { p_cn: string; p_den: string; p_tu: string }
        Returns: { gio: number; so_hd: number; tien: number }[]
      }
      kpi_khach_da_co_thu: {
        Args: { p_ids: string[]; p_truoc: string }
        Returns: string[]
      }
      kt_ghi_thanh_tich: {
        Args: { p_chuoi: number; p_cn: string; p_muc_tieu: number; p_ngay: string; p_nv: string; p_thuc: number }
        Returns: boolean
      }
      kpi_khach_phuc_vu: {
        Args: { p_cn: string; p_den: string; p_tu: string }
        Returns: { khach_ids: string[] | null; nhan_vien_id: string }[]
      }
      bc_cs_hh_dong: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          dich_vu_id: string | null
          dong_id: string
          gia_rong: number | null
          goi_id: string | null
          hoa_don_id: string
          khach_id: string | null
          khach_moi: boolean
          khach_nguon: string | null
          loai: string
          ngay_hd: string
          nguoi: Json
          san_pham_id: string | null
          so_luong: number
          tt: number
        }[]
      }
      bc_hh_ban_ngay: {
        Args: { p_den: string; p_nv: string; p_tu: string }
        Returns: Json
      }
      bc_cs_hh_dong_hh: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          dich_vu_id: string | null
          dong_id: string
          gia_rong: number | null
          goi_id: string | null
          hoa_don_id: string
          khach_id: string | null
          khach_moi: boolean
          khach_nguon: string | null
          loai: string
          ngay_hd: string
          nguoi: Json
          san_pham_id: string | null
          so_luong: number
          tt: number
        }[]
      }
      bc_chot_luot_den: {
        Args: { p_cn?: string; p_nam: number }
        Returns: {
          chot: number
          den: number
          thang: number
          tu_van_id: string | null
        }[]
      }
      bc_5_ways: {
        Args: { p_cn?: string; p_nam: number }
        Returns: {
          cu_ve: number
          ds_moi: number
          ds_tong: number
          khach_den: number
          khach_moi: number
          moi_mua: number
          thang: number
        }[]
      }
      bc_phi_tl_ca: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          dich_vu_id: string | null
          dong_id: string
          hoa_don_id: string
          khach: string | null
          la_lich_su: boolean
          loai_tru: string | null
          ma_hd: string
          ngay_hd: string
          nguoi: Json
          so_luong: number
          ten: string
          thanh_tien: number
        }[]
      }
      bc_hoa_hong_doi_chieu: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          con_no_cuoi_ky: number
          khac: number
          theo_hoa_don: number
          thu_no_cu: number
          thuc_thu_don_moi: number
          tru_the_don_moi: number
          tru_the_no_cu: number
        }[]
      }
      bc_hoa_hong_gioi_thieu: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          doanh_so: number
          hoa_hong: number
          nguoi_dt: string
          nguoi_khoa: string
          nguoi_ma: string
          nguoi_ten: string
          nguon: string
          so_hd: number
          nguon_id: string | null
          loai_nguon: string
          so_dv: number
        }[]
      }
      bc_hoa_hong_gioi_thieu_ct: {
        Args: { p_cn?: string; p_den: string; p_khoa: string; p_nguon: string; p_tu: string }
        Returns: { doanh_so: number; hoa_don_id: string; hoa_hong: number; khach: string | null; khach_id: string | null; ma_hd: string; ngay: string; so_dv: number }[]
      }
      bc_hoa_hong_thuc_thu_nhom: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          doanh_so_the: number
          doanh_so_tien: number
          hoa_hong_the: number
          hoa_hong_tien: number
          nguon: string
          nhan_vien_id: string
          nhom: string
          so_hd: number
          vai: string
        }[]
      }
      bc_hoa_hong_thuc_thu: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          doanh_so_the: number
          doanh_so_tien: number
          hoa_hong_the: number
          hoa_hong_tien: number
          nguon: string
          nhan_vien_id: string
          so_hd: number
          vai: string
        }[]
      }
      bc_phieu_kho: {
        Args: { p_cn?: string; p_den: string; p_huong: string; p_nguoi?: string; p_pl?: string; p_so?: number; p_tim?: string; p_tt?: string; p_tu: string; p_tu_dong?: number }
        Returns: { chi_nhanh: string; chi_nhanh_id: string; ghi_chu: string; ma: string; mat_hang: string; ncc: string; nguoi: string; nguoi_id: string; phan_loai: string; so_mat_hang: number; thoi_gian: string; tinh_trang: string; tong_dong: number; tong_sl: number; tong_tien: number; tong_tien_tat_ca: number }[]
      }
      bc_kho_nhap: {
        Args: {
          p_cn?: string
          p_den: string
          p_ncc?: string
          p_nguon?: string
          p_so?: number
          p_tim?: string
          p_tong?: boolean
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          gia_nhap: number
          giam_gia: number
          han: string
          khoa: string
          lo: string
          ma: string
          ma_phieu: string
          ncc: string
          nhom: string
          san_pham_id: string
          so_luong: number
          ten: string
          thoi_gian: string
          tong_chi_phi: number
          tong_dong: number
          tong_tien: number
        }[]
      }
      bc_kho_nhap_xuat: {
        Args: {
          p_cn?: string
          p_den: string
          p_nhom?: string
          p_so?: number
          p_tim?: string
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          cuoi: number
          dau: number
          gia_ban: number
          gia_nhap_tb: number
          gia_von: number
          ma: string
          nhap: number
          nhap_cd: number
          nhom: string
          san_pham_id: string
          ten: string
          tong_cuoi: number
          tong_dau: number
          tong_dong: number
          tong_nhap: number
          tong_xuat: number
          xuat: number
          xuat_cd: number
        }[]
      }
      bc_kho_xuat: {
        Args: {
          p_cn?: string
          p_den: string
          p_loai?: string
          p_so?: number
          p_tim?: string
          p_tong?: boolean
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          gia_tb: number
          gia_von: number
          han: string
          khoa: string
          lo: string
          ma: string
          ma_phieu: string
          nguoi_nhan: string
          nhom: string
          phan_loai: string
          san_pham_id: string
          so_luong: number
          ten: string
          thoi_gian: string
          tong_dong: number
        }[]
      }
      bc_lich_su_dung_the: {
        Args: {
          p_cn?: string
          p_den: string
          p_loai?: string
          p_so?: number
          p_ten_the?: string
          p_tim?: string
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          chi_nhanh: string
          dien_thoai: string
          hoa_don_id: string
          khach: string
          khach_id: string
          loai_the: string
          ma_hd: string
          ma_the: string
          ngay: string
          so_lan: number
          ten_the: string
          tien: number
          tong_dong: number
          tong_lan: number
          tong_tien: number
        }[]
      }
      bc_muc_ban: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          doanh_so: number
          loai: string
          muc_id: string
          so_luong: number
          ten: string
        }[]
      }
      bc_khach_cua_muc: {
        Args: { p_cn?: string; p_den: string; p_gioi_han?: number; p_loai: string; p_ten: string; p_tu: string }
        Returns: {
          dien_thoai: string
          ho_ten: string
          hoa_don_id: string
          khach_id: string
          ma_hd: string
          ngay_hd: string
          so_luong: number
          thanh_tien: number
          tong_dong: number
        }[]
      }
      bc_hoa_hong_nv_nhom: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          doanh_so: number
          hoa_hong: number
          nhan_vien_id: string
          nhom: string
          so_dong: number
        }[]
      }
      bc_hoa_hong_nv_chi_tiet: {
        Args: { p_cn?: string; p_den: string; p_gioi_han?: number; p_nv: string; p_tu: string }
        Returns: {
          doanh_so: number
          hoa_don_id: string
          hoa_hong: number
          khach: string
          loai: string
          ma_hd: string
          ngay_hd: string
          so_luong: number
          ten_dong: string
          tong_dong: number
          vai: string
        }[]
      }
      bc_nhan_vien: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          doanh_so: number
          hoa_hong: number
          nhan_vien_id: string
          so_dong: number
          vai: string
        }[]
      }
      bc_ban_chia: {
        Args: { p_cn?: string; p_den?: string; p_tu?: string }
        Returns: {
          doanh_so: number
          dong_id: string
          hoa_don_id: string
          khach: string | null
          loai: string
          ma_hd: string
          ngay: string
          nguoi: Json
          so_luong: number
          ten: string
          thuc_thu: number
          tru_the_hd: number
        }[]
      }
      bc_chi_tiet_ca: {
        Args: { p_cn?: string; p_den?: string; p_loai?: string; p_nv?: string; p_so?: number; p_tim?: string; p_tu?: string; p_tu_dong?: number }
        Returns: {
          bac_si: string | null
          dong_id: string
          ghi_cong: number | null
          gia_tri_ca: number | null
          hoa_don_id: string | null
          khach: string | null
          khach_id: string | null
          loai: string
          ma_hd: string | null
          ma_the: string | null
          ngay: string
          nguoi_ban: string | null
          nguoi_ban_the: string | null
          nguon: string
          so_luong: number
          ten: string
          tien_hd: number | null
          tong: number
          tong_ghi_cong: number | null
          tri_lieu: string | null
          tu_van: string | null
          vai_nv: string | null
        }[]
      }
      bc_nhan_vien_ghi_cong: {
        Args: { p_cn?: string; p_den?: string; p_tu?: string }
        Returns: {
          ds_dich_vu: number
          ds_san_pham: number
          ds_the: number
          ds_tu_van: number
          ho_ten: string
          nhan_vien_id: string
          so_phuc_vu: number
          so_san_pham: number
          so_the: number
          so_tu_van: number
        }[]
      }
      bc_nhan_vien_sh: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          ds_dich_vu: number
          ds_san_pham: number
          ds_the: number
          ds_tu_van: number
          ho_ten: string
          nhan_vien_id: string
          so_phuc_vu: number
          so_san_pham: number
          so_the: number
          so_tu_van: number
        }[]
      }
      bc_phan_bo: {
        Args: { p_cn?: string }
        Returns: {
          nhan: string
          nhom: string
          so: number
          tien: number
        }[]
      }
      bc_phan_bo_nhom: {
        Args: { p_cn?: string; p_nhom?: string[] }
        Returns: {
          nhan: string
          nhom: string
          so: number
          tien: number
        }[]
      }
      bc_phieu_marketing: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          co_hoa_don: number
          da_dat_lich: number
          da_lien_he: number
          hop_le: number
          khach_den: number
          nguon_id: string
          so_lead: number
          thuc_thu: number
        }[]
      }
      bc_san_pham_dich_vu: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          loai: string
          ma: string
          sau: number
          so_luong: number
          ten: string
          thuc_nhan: number
          tru_the: number
          truoc: number
        }[]
      }
      bc_cong_no_phan_bo: {
        Args: { p_cn?: string; p_gioi_han?: number; p_loc?: string; p_q?: string }
        Returns: Json
      }
      bc_the_con_du: {
        Args: { p_cn?: string }
        Returns: {
          du_tien: number
          gia_tri_buoi: number
          so_buoi: number
          so_the_khong_gioi_han: number
          so_the_lan: number
          so_the_tien: number
        }[]
      }
      bc_theo_chi_nhanh: {
        Args: { p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string
          ck_ban: number
          ck_no: number
          con_no: number
          da_thu: number
          doanh_thu: number
          so_don: number
          so_nhan_vien: number
          ten: string
          tm_ban: number
          tm_no: number
        }[]
      }
      bc_theo_khach_hang: {
        Args: {
          p_cn?: string
          p_den: string
          p_hang?: string
          p_nhom?: string[]
          p_so?: number
          p_tim?: string
          p_tu: string
          p_tu_dong?: number
        }
        Returns: {
          dien_thoai: string
          doanh_thu: number
          hang: string
          ho_ten: string
          khach_id: string
          la_moi: boolean
          ma: string
          no_moi: number
          so_don: number
          t_doanh_thu: number
          t_dt_cu: number
          t_dt_moi: number
          t_khach: number
          t_khach_cu: number
          t_khach_moi: number
          t_thu_cu: number
          t_thu_moi: number
          t_thu_no: number
          t_thuc_thu: number
          thu_no: number
          thuc_thu: number
          tong_dong: number
        }[]
      }
      bc_thu_ngan: {
        Args: { p_cn?: string; p_den: string; p_nhom?: string; p_tu: string }
        Returns: {
          cac_ten: string
          con_no: number
          da_thu: number
          doanh_so: number
          doanh_thu: number
          khoa: string
          ky: string
          so_don: number
          thu_ngan: string
          tru_the_tien: number
        }[]
      }
      bc_ti_le_chot: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: {
          cho_chot: number
          chot: number
          khong_chot: number
          so_phieu: number
          tong_bao_gia: number
          tong_bao_gia_chot: number
          tu_van_vien_id: string
        }[]
      }
      bc_ton_theo_lo: {
        Args: {
          p_cn?: string
          p_han?: string
          p_so?: number
          p_tim?: string
          p_tt?: string
          p_tu_dong?: number
        }
        Returns: {
          chi_nhanh: string
          han: string
          khoa: string
          lo: string
          ma: string
          nhap: number
          san_pham_id: string
          ten: string
          ton: number
          tong_dong: number
          xuat: number
        }[]
      }
      bo_dau: { Args: { s: string }; Returns: string }
      buoi_da_lam_nv: {
        Args: { p_den: string; p_nv: string; p_tu: string }
        Returns: {
          so_buoi: number
          so_khach: number
        }[]
      }
      cap_phieu: { Args: { p_id: string; p_nguoi: string }; Returns: undefined }
      cap_them_phieu: {
        Args: {
          p_bac_si_xn: string
          p_id: string
          p_ly_do: string
          p_nguoi: string
          p_san_pham: string
          p_so_luong: number
        }
        Returns: undefined
      }
      cau_hinh_so: {
        Args: { p_khoa: string; p_mac_dinh: number }
        Returns: number
      }
      cham_soc_hien: {
        Args: { p_cn?: string; p_loai?: string; p_sau_dt?: number }
        Returns: {
          chi_nhanh_id: string
          hang: string
          hen_ngay: string
          khach_id: string
          lich_id: string
          loai: string
          moc: number
          ngay_goc: string
        }[]
      }
      cham_soc_ung_vien: {
        Args: { p_cn?: string; p_loai?: string; p_sau_dt?: number }
        Returns: {
          chi_nhanh_id: string
          khach_id: string
          lich_id: string
          loai: string
          moc: number
          ngay_goc: string
        }[]
      }
      chi_ky_luong: {
        Args: {
          p_bo_qua_kiem?: boolean
          p_ky: string
          p_ngay: string
          p_nguoi: string
          p_quy: string
        }
        Returns: undefined
      }
      tao_buoc_duyet: {
        Args: { p_de_xuat: string }
        Returns: number
      }
      duyet_buoc_de_xuat: {
        Args: { p_buoc: string; p_ghi_chu: string; p_nguoi: string; p_thay: boolean }
        Returns: undefined
      }
      tu_choi_buoc_de_xuat: {
        Args: { p_buoc: string; p_ly_do: string; p_nguoi: string; p_thay: boolean }
        Returns: undefined
      }
      tra_ve_bo_sung_buoc: {
        Args: { p_buoc: string; p_ly_do: string; p_nguoi: string; p_thay: boolean }
        Returns: undefined
      }
      gui_lai_de_xuat: {
        Args: { p_de_xuat: string; p_ghi_chu: string; p_link: string; p_noi_dung: string; p_nguoi: string }
        Returns: undefined
      }
      dong_ho_so_de_xuat: {
        Args: { p_de_xuat: string; p_nguoi: string }
        Returns: undefined
      }
      bao_cao_quy_ngay: {
        Args: { p_chi_nhanh: string; p_den: string; p_tu: string }
        Returns: { huong: string; ngay: string; nhom: string | null; quy_id: string; tien: number }[]
      }
      bao_cao_quy_theo_tai_khoan: {
        Args: { p_chi_nhanh: string; p_den: string; p_tu: string }
        Returns: { huong: string; nhom: string | null; quy_id: string; tai_khoan_id: string | null; tien: number }[]
      }
      chi_thuc_te_theo_khoan: {
        Args: { p_cn?: string; p_den: string; p_tu: string }
        Returns: { chi_nhanh_id: string; loai_thu_chi_id: string | null; so_phieu: number; tien: number }[]
      }
      chi_theo_de_xuat: {
        Args: {
          p_bo_qua_kiem?: boolean
          p_de_xuat: string
          p_loai_thu_chi: string
          p_ngay: string
          p_nguoi: string
          p_quy: string
        }
        Returns: undefined
      }
      chot_hoa_don: {
        Args: { p_id: string; p_nguoi: string }
        Returns: undefined
      }
      chot_hoa_don_doi_diem: {
        Args: { p_diem: number; p_id: string; p_nguoi: string; p_tien: number }
        Returns: undefined
      }
      chot_hoa_don_voucher: {
        Args: {
          p_diem: number
          p_id: string
          p_ma: string
          p_nguoi: string
          p_tien_diem: number
          p_tien_voucher: number
        }
        Returns: undefined
      }
      dat_lich_online: {
        Args: {
          p_bat_dau: string
          p_cn: string
          p_dv: string[]
          p_ghi_chu: string
          p_gioi_tinh: string
          p_ho_ten: string
          p_ip_bam: string
          p_nv: string | null
          p_sdt: string
          p_so_khach: number
          p_ref?: string | null
        }
        Returns: Json
      }
      con_cho_online: {
        Args: { p_bd: string; p_cn: string; p_kt: string }
        Returns: boolean
      }
      cong_chuan_thang: {
        Args: { p_khung: string; p_nam: number; p_thang: number }
        Returns: number
      }
      dong_canh_bao: { Args: { p_id: number; p_nguoi: string; p_trang_thai: string; p_ly_do: string }; Returns: undefined }
      quet_canh_bao_kho: { Args: never; Returns: number }
      quet_noi_bo: { Args: never; Returns: number }
      dem_canh_bao_nhanh: { Args: { p_cn?: string }; Returns: Json }
      ds_khach_ngu_dong: { Args: { p_cn?: string; p_ngay?: number; p_gioi_han?: number }; Returns: { khach_id: string; ma: string; ho_ten: string; nguoi_phu_trach_id: string | null; cuoi: string; so_ngay: number }[] }
      lead_co_hoi_khach_cu: { Args: { p_khach: string; p_nguon: string | null; p_cn: string | null; p_nhu_cau: string; p_ma_ngoai?: string | null; p_luc?: string; p_tao_boi?: string | null; p_bo_qua_khi_co_lich?: boolean; p_tt?: string }; Returns: Json }
      ghi_nhip_dong_bo: { Args: { p_ten: string; p_ok: boolean; p_loi?: string | null; p_chi_tiet?: Json | null }; Returns: undefined }
      danh_thuc_tao_dot: { Args: { p_ten: string; p_cn: string | null; p_tu: number; p_den: number | null; p_nhom: string | null; p_so: number; p_nguoi: string[]; p_tao_boi: string }; Returns: string }
      ds_danh_thuc: { Args: { p_dot?: string | null; p_nguoi?: string | null; p_cn?: string | null }; Returns: { dot_id: string; ngay_bat_dau: string; khach_id: string; ma: string; ho_ten: string; dien_thoai: string; chi_nhanh_id: string | null; nguoi_goi_id: string | null; so_ngay_ngu: number | null; cuoi: string | null; goi_tt: string | null; goi_luc: string | null; goi_nguoi_id: string | null; so_lan_goi: number; ngay_goi_lai: string | null; khong_can_goi_lai: boolean; dat_lich_ngay: string | null; quay_lai_ngay: string | null }[] }
      ds_khach_the_con_buoi: { Args: { p_cn?: string; p_ngay?: number; p_tre?: number; p_tt?: string; p_khach?: string; p_gioi_han?: number }; Returns: { tong: number; khach_id: string; ma: string; ho_ten: string; dien_thoai: string; chi_nhanh_id: string | null; so_the: number; ma_the: string; ten_goi: string; so_buoi_con: number; han_dung: string | null; lan_cuoi: string; so_ngay_chua_qua: number; trang_thai: string | null; ghi_chu: string | null; nhac_id: string | null }[] }
      dem_vi_pham_quy_dinh: { Args: { p_cn?: string; p_tu: string; p_pct?: number }; Returns: Json }
      tinh_lai_quy_tt_ngay: { Args: never; Returns: number }
      dem_cham_soc: {
        Args: { p_cn?: string; p_sau_dt?: number }
        Returns: {
          hang: string
          so: number
        }[]
      }
      diem_du_kien_hoa_don: {
        Args: { p_hoa_don: string }
        Returns: {
          diem: number
          hang: string
          so_tien: number
        }[]
      }
      diem_ra_tien: {
        Args: { p_diem: number; p_hang: string }
        Returns: number
      }
      diem_tich_duoc: {
        Args: { p_hang: string; p_so_tien: number }
        Returns: number
      }
      doi_chieu_phieu: {
        Args: { p_id: string; p_nguoi: string }
        Returns: undefined
      }
      ds_cham_soc: {
        Args: {
          p_cn?: string
          p_loai: string
          p_sau_dt?: number
          p_so?: number
          p_tu?: number
        }
        Returns: {
          chi_nhanh_id: string
          dich_vu: string
          dien_thoai: string
          gio: string
          goi_chi_tiet: string
          goi_luc: string
          goi_nguoi: string
          goi_noi_dung: string
          goi_tt: string
          hang: string
          hen_ngay: string
          ho_ten: string
          khach_id: string
          lich_id: string
          lich_tt: string
          loai: string
          ma: string
          moc: number
          ngay_goc: string
          so_lan_goi: number
          tong: number
        }[]
      }
      ds_goi_y_lich: {
        Args: {
          p_bao_truoc?: number
          p_cn?: string
          p_dich_vu?: string
          p_gioi_han?: number
          p_khach?: string
          p_loai?: string
          p_nhom?: string
          p_tre_toi_da?: number
          p_tt?: string
        }
        Returns: {
          chi_nhanh_id: string
          den_han: string
          dich_vu_id: string
          dien_thoai: string
          ghi_chu: string
          ho_ten: string
          ke_tiep_ngay: string
          khach_id: string
          lan_cuoi: string
          lich_sap_toi: string
          loai: string
          ma: string
          nhac_id: string
          so_ngay: number
          so_ngay_con: number
          ten_dich_vu: string
          tong: number
          trang_thai: string
        }[]
      }
      ds_tai_kham: {
        Args: {
          p_bao_truoc?: number
          p_cn?: string
          p_gioi_han?: number
          p_khach?: string
          p_tre_toi_da?: number
        }
        Returns: {
          chi_nhanh_id: string
          den_han: string
          dien_thoai: string
          ghi_chu: string
          han_dung: string
          ho_ten: string
          khach_id: string
          khoang_cach: number
          khong_gioi_han: boolean
          lan_cuoi: string
          ma: string
          ma_the: string
          nhac_id: string
          so_buoi_con: number
          so_ngay_tre: number
          so_the: number
          ten_goi: string
          the_id: string
          tong: number
          trang_thai: string
        }[]
      }
      ds_the_sap_het: {
        Args: {
          p_buoi?: number
          p_cn?: string
          p_gioi_han?: number
          p_khach?: string
          p_ngay?: number
        }
        Returns: {
          chi_nhanh_id: string
          dien_thoai: string
          han_dung: string
          ho_ten: string
          khach_id: string
          loai: string
          ly_do: string
          ma: string
          ma_the: string
          ngay_cap: string
          so_buoi_con: number
          so_du_tien: number
          so_ngay_con: number
          ten_goi: string
          the_id: string
          tong: number
        }[]
      }
      dung_luong_kho_anh_mb: { Args: never; Returns: number }
      duyet_phieu_kiem_ke: {
        Args: { p_bo_qua_kiem?: boolean; p_nguoi: string; p_phieu: string }
        Returns: undefined
      }
      duyet_xu_ly_vat_tu: {
        Args: { p_bo_qua_kiem?: boolean; p_id: string; p_nguoi: string }
        Returns: undefined
      }
      duyet_yeu_cau_dat_lich: {
        Args: { p_id: string; p_nguoi: string }
        Returns: string
      }
      gan_nhom_theo_loc: {
        Args: {
          p: Json
          p_ap_dung?: boolean
          p_che_do: string
          p_du_kien?: number
          p_nhom: string
        }
        Returns: Json
      }
      ghi_click_link: { Args: { p_ma: string }; Returns: string }
      ghi_danh_gia_sau_dieu_tri: {
        Args: {
          p_ghi_chu: string
          p_hoa_don: string
          p_ket_qua: string
          p_lich: string
          p_ly_do: string
          p_nguoi: string
        }
        Returns: {
          r_chi_nhanh_id: string
          r_danh_gia_id: string
          r_khieu_nai_id: string
          r_khieu_nai_moi: boolean
        }[]
      }
      khung_gio_online: {
        Args: { p_cn: string; p_ngay: string; p_nv?: string; p_phut: number; p_so_khach?: number }
        Returns: { con_cho: boolean; gio: string }[]
      }
      gio_trong_online: {
        Args: { p_cn: string; p_ngay: string; p_phut: number }
        Returns: string[]
      }
      go_dot_hr: { Args: { p_dot: string }; Returns: Json }
      go_dot_nhap: { Args: { p_dot: string }; Returns: Json }
      gui_chuyen_kho: {
        Args: {
          p_den: string
          p_ghi_chu: string
          p_han: string
          p_lo: string
          p_nguoi: string
          p_sl: number
          p_sp: string
          p_tu: string
        }
        Returns: string
      }
      gui_yeu_cau_dat_lich: {
        Args: {
          p_bat_dau: string
          p_cn: string
          p_dv: string[]
          p_ghi_chu: string
          p_ho_ten: string
          p_ip_bam: string
          p_sdt: string
        }
        Returns: string
      }
      hh_cai: {
        Args: { p_loai: string; p_muc: string; p_nv?: string; p_vai: string }
        Returns: {
          so_tien: number
          ti_le: number
        }[]
      }
      hh_sao_chep: {
        Args: {
          p_dich_khoa: string
          p_dich_kieu: string
          p_ghi_de?: boolean
          p_nguon_khoa: string
          p_nguon_kieu: string
        }
        Returns: {
          ghi_de: number
          giu_nguyen: number
          them: number
        }[]
      }
      hh_ti_le: {
        Args: { p_loai: string; p_muc: string; p_nv?: string; p_vai: string }
        Returns: number
      }
      hh_tinh: {
        Args: {
          p_doanh_so: number
          p_loai: string
          p_muc: string
          p_nv?: string
          p_so_luong: number
      hh_gia_1_lan_the: {
        Args: { p_the_sh_id: number }
        Returns: number
      }
      hh_la_dong_the: {
        Args: { p_dong: string }
        Returns: boolean
      }
      hh_nguoi: {
        Args: { p_dong: string; p_nv: string; p_ti_le_chia: number; p_vai: string }
        Returns: number
      }
          p_vai: string
        }
        Returns: number
      }
      hh_xem_truoc_sao_chep: {
        Args: {
          p_dich_khoa: string
          p_dich_kieu: string
          p_nguon_khoa: string
          p_nguon_kieu: string
        }
        Returns: {
          hanh_dong: string
          loai: string
          muc_id: string
          so_tien: number
          so_tien_cu: number
          ti_le: number
          ti_le_cu: number
          vai: string
        }[]
      }
      hoan_tat_phieu: {
        Args: { p_dem_sau: number; p_dong: Json; p_id: string; p_nguoi: string }
        Returns: undefined
      }
      hom_nay: { Args: never; Returns: string }
      huy_buoi: {
        Args: { p_buoi: string; p_ly_do: string; p_nguoi: string }
        Returns: undefined
      }
      huy_chuyen_kho: {
        Args: { p_nguoi: string; p_phieu: string }
        Returns: undefined
      }
      dao_dong_thanh_toan_hd_huy: {
        Args: { p_ly_do: string; p_nguoi: string; p_tt_id: string }
        Returns: string
      }
      huy_hoa_don: {
        Args: {
          p_ghi_nham?: boolean
          p_id: string
          p_ly_do: string
          p_nguoi: string
        }
        Returns: undefined
      }
      huy_phieu: {
        Args: { p_id: string; p_ly_do: string; p_nguoi: string }
        Returns: undefined
      }
      khach_cho_lich: {
        Args: { p_ids: string[] }
        Returns: {
          dien_thoai: string
          hang: string
          ho_ten: string
          id: string
          ma: string
          nguoi_phu_trach_id: string
        }[]
      }
      kho_nhap_noi_bo: {
        Args: { p_cn: string; p_ghi_chu: string; p_nguoi: string; p_sl: number; p_sp: string }
        Returns: string
      }
      kho_tieu_dung_noi_bo: {
        Args: { p_cn: string; p_ghi_chu: string; p_nguoi: string; p_sl: number; p_sp: string }
        Returns: string
      }
      khoa_ky: {
        Args: { p_ghi_chu: string; p_nguoi: string; p_thang: string }
        Returns: undefined
      }
      khoa_tat_ca_bang: { Args: never; Returns: undefined }
      kiem_kho_xuat: {
        Args: {
          p_chan_het_ton: boolean
          p_cn: string
          p_sl: number
          p_sp: string
          p_ten: string
        }
        Returns: undefined
      }
      kiem_trung_lich: {
        Args: { p_bo_qua?: string[]; p_cn: string; p_muc: Json }
        Returns: {
          bat_dau: string
          chan: boolean
          ket_thuc: string
          khach: string
          loai: string
          muc: number
          ten: string
        }[]
      }
      kiem_token_cron: { Args: { p: string }; Returns: boolean }
      loc_khach: {
        Args: { p: Json; p_so?: number; p_tu?: number }
        Returns: {
          dong: Json
          tong: number
        }[]
      }
      luu_bao_cao_sang: { Args: { p_ngay?: string }; Returns: number }
      mo_lai_ky: {
        Args: { p_ly_do: string; p_nguoi: string; p_thang: string }
        Returns: undefined
      }
      nhan_chuyen_kho: {
        Args: {
          p_ly_do: string
          p_nguoi: string
          p_phieu: string
          p_sl_thuc: number
        }
        Returns: undefined
      }
      nhan_hang_don_mua: {
        Args: { p_don: string; p_dong: Json; p_nguoi: string }
        Returns: undefined
      }
      nhan_phieu: {
        Args: { p_dem_truoc: number; p_id: string; p_nguoi: string }
        Returns: undefined
      }
      so_du_phep: { Args: { p_nam: number; p_nv: string }; Returns: number }
      so_lieu_khach: { Args: never; Returns: Json }
      so_quy_dao_sh: {
        Args: { p_ly_do: string; p_nguoi: string; p_sh_ids: number[] }
        Returns: number
      }
      so_quy_nhap_sh: { Args: { p_dong: Json; p_nguoi: string }; Returns: number }
      so_quy_theo_tai_khoan: { Args: { p_den: string; p_tu: string }; Returns: Json }
      so_quy_tong: {
        Args: { p_den: string; p_quy: string[]; p_tu: string }
        Returns: {
          chi: number
          dau: number
          hien_tai: number
          nap: number
          rut: number
          thu: number
        }[]
      }
      luu_tuy_chon_gia_dich_vu: { Args: { p_dich_vu: string; p_ds: Json }; Returns: number }
      tinh_han_the: { Args: { p_thang: number | null; p_ngay: number | null; p_tu: string }; Returns: string | null }
      so_tiep_theo: { Args: { p_khoa: string }; Returns: number }
      lead_gd_cau_hinh: { Args: { p_phien_ban: number; p_thao_tac: string; p_id: string; p_ten: string; p_mau: string; p_sla: number }; Returns: number }
      tao_phieu_theo_buoi: { Args: { p_buoi: string; p_nguoi: string }; Returns: string }
      sua_dong_phieu_buoi: { Args: { p_dong: string; p_so_luong: number; p_nguoi: string }; Returns: undefined }
      them_dong_phieu_buoi: { Args: { p_phieu: string; p_san_pham: string; p_so_luong: number; p_nguoi: string }; Returns: string }
      xoa_dong_phieu_buoi: { Args: { p_dong: string; p_nguoi: string }; Returns: undefined }
      xac_nhan_phieu_buoi: { Args: { p_id: string; p_nguoi: string }; Returns: undefined }
      chot_phieu_ngay: { Args: { p_chi_nhanh: string; p_ngay: string; p_nguoi: string; p_cho_am?: boolean }; Returns: Json }
      tru_kho_phieu_buoi: { Args: { p_id: string; p_nguoi: string }; Returns: Json }
      tru_kho_bu_phieu_buoi: { Args: { p_id: string; p_nguoi: string; p_xac_nhan_trong?: boolean }; Returns: Json }
      tao_phieu_cap: {
        Args: {
          p_bac_si: string
          p_chi_dinh: Json
          p_chi_nhanh: string
          p_dich_vu: string
          p_khach: string
          p_ktv: string
          p_lich: string
          p_nguoi: string
        }
        Returns: string
      }
      tao_phieu_kiem_ke: {
        Args: {
          p_cn: string
          p_ghi_chu: string
          p_loai: string
          p_ngay: string
          p_nguoi: string
          p_nguoi_2: string
        }
        Returns: string
      }
      thanh_toan_ncc: {
        Args: {
          p_ghi_chu: string
          p_loai_thu_chi?: string
          p_ncc: string
          p_ngay: string
          p_nguoi: string
          p_quy: string
          p_so_tien: number
        }
        Returns: undefined
      }
      thong_ke_khach: { Args: never; Returns: Json }
      tong_khach_dung_the: { Args: { p_cap_den?: string; p_cap_tu?: string; p_cn?: string; p_han_den?: string; p_han_tu?: string; p_hom?: string; p_loai?: string; p_nhom?: string; p_sdt?: string; p_tim?: string; p_tim_kd?: string; p_tt?: string }; Returns: Json }
      the_dung_loc: { Args: { p_cap_den?: string; p_cap_tu?: string; p_cn?: string; p_han_den?: string; p_han_tu?: string; p_hom?: string; p_loai?: string; p_nhom?: string; p_sdt?: string; p_tim?: string; p_tim_kd?: string; p_tt?: string }; Returns: Database["public"]["Views"]["v_the_khach"]["Row"][] }
      the_gan_nhat: { Args: { p_ids: string[] }; Returns: { ngay: string; the_id: string }[] }
      dem_the_sap_het_han: { Args: { p_cn?: string; p_hom?: string }; Returns: Json }
      khach_gan_den: { Args: { p_cn?: string; p_den?: string; p_lim?: number; p_off?: number; p_q?: string; p_tu?: string }; Returns: { hd_id: string; hd_ma: string; khach_id: string; ngay: string; tien: number }[] }
      msc_khach_den_ngay: { Args: { p_den: string; p_tu: string }; Returns: { chi_nhanh_id: string; khach_den: number; khach_le: number; ngay: string | null }[] }
      msc_doanh_thu_buoi: { Args: { p_den: string; p_tu: string }; Returns: { chi_nhanh_id: string; dich_vu_id: string | null; doanh_so_dv_le: number; doanh_thu_buoi: number; ngay: string; so_buoi: number; so_dv_le: number }[] }
      msc_gia_von_vat_tu: {
        Args: { p_den: string; p_tu: string }
        Returns: { chi_nhanh_id: string; dich_vu_id: string | null; gia_tri_chua_tru_kho: number | null; gia_von: number; ngay: string; so_dong_thieu_gia: number; so_luong_thieu_gia: number; so_phieu: number; so_phieu_chua_tru_kho: number }[]
      }
      msc_gia_von_hang_ban: {
        Args: { p_den: string; p_tu: string }
        Returns: { chi_nhanh_id: string; doanh_thu: number; doanh_thu_chua_co_gia_von: number; doanh_thu_co_gia_von: number; gia_von: number; ngay: string; so_dong: number; so_dong_chua_co_gia_von: number }[]
      }
      msc_hieu_suat: {
        Args: { p_den: string; p_tu: string }
        Returns: {
          chi_nhanh_id: string; ds_ban: number; ds_phuc_vu: number; ds_tu_van: number; nhan_vien_id: string; phut_thuc_hien: number; so_ca_phuc_vu: number; so_don_ban: number; so_don_tu_van: number
          so_dong_ban: number; so_luot_co_gio: number; so_phieu_cho_chot: number; so_phieu_chot: number; so_phieu_tu_van: number
        }[]
      }
      khach_gan_den_tong: { Args: { p_chua_den?: number; p_chua_tu?: number; p_cn?: string; p_den?: string; p_q?: string; p_tu?: string }; Returns: number }
      khach_gan_den_het: { Args: { p_cn?: string }; Returns: { hd_ma: string | null; khach_id: string; ngay: string; so_ngay: number; tien: number | null }[] }
      khach_gan_den_tong_2: { Args: { p_chua_den?: number; p_chua_tu?: number; p_cn?: string; p_den?: string; p_q?: string; p_tt_den?: number; p_tt_tu?: number; p_tu?: string }; Returns: number }
      thong_ke_khach_ngay: { Args: { p_den?: string; p_so_ngay?: number }; Returns: Json }
      nhac_cham_soc_loc: {
        Args: { p_cn?: string; p_den?: string; p_lim?: number; p_off?: number; p_phu_trach?: string; p_q?: string; p_tt?: string; p_tu?: string }
        Returns: { id: string; khach_id: string; ngay: string; so_lan: number; tong: number }[]
      }
      sua_the: {
        Args: {
          p_doi_chu?: boolean
          p_doi_gia?: boolean
          p_doi_ghi_chu?: boolean
          p_doi_han?: boolean
          p_gia?: number
          p_ghi_chu?: string
          p_han?: string
          p_khach?: string
          p_ly_do?: string
          p_nguoi: string
          p_the: string
        }
        Returns: undefined
      }
      duyet_yeu_cau_dieu_chinh_the: {
        Args: { p_nguoi: string; p_yc: string }
        Returns: undefined
      }
      thu_hoi_the: {
        Args: { p_ly_do: string; p_nguoi: string; p_the: string }
        Returns: undefined
      }
      thuc_hien_buoi: {
        Args: {
          p_bac_si: string
          p_dich_vu: string
          p_ghi_chu: string
          p_lich: string
          p_ngay: string
          p_nguoi: string
          p_nv: string
          p_tham_so: Json
          p_the: string
        }
        Returns: string
      }
      thue_luy_tien: { Args: { p_tntt: number }; Returns: number }
      tinh_giam_voucher: {
        Args: { p_hoa_don: string; p_voucher: string }
        Returns: number
      }
      tinh_ky_luong: { Args: { p_ky: string }; Returns: number }
      tinh_lai_hoa_don: { Args: { p_id: string }; Returns: undefined }
      ton_kho: {
        Args: { p_chi_nhanh: string; p_san_pham: string }
        Returns: number
      }
      tong_hop_cong: {
        Args: { p_cn?: string; p_nam: number; p_thang: number }
        Returns: {
          cong_chuan: number
          cong_di_lam: number
          cong_tac: number
          cong_tinh_luong: number
          cong_tru_tre: number
          khung: string
          ngay_vang: number
          nghi_khong_luong: number
          nghi_le: number
          nhan_vien_id: string
          ot_gio: number
          phep_co_luong: number
          phut_tre: number
          phut_ve_som: number
          so_lan_tre: number
          so_lan_ve_som: number
        }[]
      }
      top_ban_thang: {
        Args: { p_cn?: string; p_tu: string }
        Returns: {
          nhom: string
          so: number
          ten: string
          tien: number
        }[]
      }
      top_khach_chi_12_thang: {
        Args: { p_cn?: string; p_so?: number }
        Returns: {
          chi: number
          ho_ten: string
        }[]
      }
      tuy_chon_loc_khach: { Args: never; Returns: Json }
      vai_tai_chi_nhanh: { Args: { p_cn: string; p_nv: string }; Returns: string }
      voucher_loai_dong: { Args: { p_gioi_han: string }; Returns: string[] }
      xh_the_gia_han: {
        Args: { p_cn?: string; p_den: string; p_so?: number; p_tu: string }
        Returns: { goi_id: string; so_khach: number; so_lan: number; ten: string; tien: number }[]
      }
      xong_buoi_cho: {
        Args: { p_bac_si: string; p_de_xuat: string; p_ghi_chu: string; p_id: string; p_ngay?: string; p_nguoi: string; p_nv: string[]; p_tham_so: Json; p_tinh_trang: string; p_tu_van: string[] }
        Returns: string
      }
      xu_ly_lech_chuyen_kho: {
        Args: { p_cach: string; p_nguoi: string; p_phieu: string }
        Returns: undefined
      }
      xuat_khan_cap: {
        Args: {
          p_cn: string
          p_de_nghi: string
          p_han: string
          p_khach: string
          p_lo: string
          p_ly_do: string
          p_nguoi: string
          p_nhan: string
          p_quyet_dinh: string
          p_sl: number
          p_sp: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
