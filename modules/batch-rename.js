import { T as __xT } from "./textTable.js?v=2.8.16";
export function sanitizeThemeName(str) {
    if (!str)
        return '';
    return str.trim();
}
export function initBatchRename(config = {}) {
    const { getSelectedForBatch = () => new Set(), runChanges, callGenericPopup, toastr, escapeHtml = (s) => String(s || '') } = config;
    async function performBatchRename(renameLogic, names = Array.from(getSelectedForBatch())) {
        const changes = names.map(from => ({ from, to: renameLogic(from) })).filter(t => t.from !== t.to);
        if (changes.length)
            await runChanges(changes);
        else
            toastr.info(__xT("Vl9iVYlte7F5jeDfsJCAR4r1"));
    }
    async function openBatchRenamePopup(themeNames) {
        if (!themeNames || themeNames.length === 0)
            return;
        const popupHtml = `${__xT("FYAeDvZ21-Uf_CjKevDwJJcwSp2gzsmVnAKdJEpkxi4K_UlWi3KAUqB41ZjOGMVv_SBvWB_gvHBohfGUaQBDAcVJxagyaxhAALaEE5EOzvSZieldketzfTJj4KhtKmphdDRs9cdWZyfWng4ZaHr4MohsOe_oiB8Q9M82GhcwD8W6qwFvsUypOTWH36iM2UI3dmoIWN8UhCZzY_pmIcBhpKs8ZPA9TVp20e79L_zZt4OWrB6YxCrRM16_gY_rlL1veD2hV63WPR4Gn8d2UoVmSmewW6nfzNBQm3TvZ8_MY8IAUfKqOMcrPucGGYdhsUvBga0gSYEcxLnkpfBO4VoDnr4-ruLRegNVbAh33p3KZKcFLVMN2BQJV_MXWJgr4NTCYH0iQvrVuiEe9ldY23H7Js3jrFnhIEMEdOI_niKGqGl4J4nu7trErE9SdSRa1UqOduwHLOH0khU1q5IpgV9WW8GYhok6IFJwnvRms_9ShsIlgWcIr6BGp089exuj7tzflJ1gOHPh5xBKgMefOE4xV4UW3foZEx3DO3aGlqFmb2U7Z3KOePGUC5skp0koTWNWpaXUOxwAP4iEh7wMxNxywaDnZWnes3ApTcaCRJiilsnDGFbaFWLwVU_M")}${themeNames.length}${__xT("qtselBFUyMBspT810eTQz5-uMd-qHF08VGN2h4OvGjJ4oipw64rsCBJcIgJtDQJkz0a4o4B5SUrv77ICgnNmMSfLs2aJEOTWNAWHuOeN4Ch02mTjUgQGviz8nPcKAVni2vPwTElXASw-xaDLM_kAffTF9mi0HkxjPcz36BnVMAtxqXlShl633wBulnqKRyIDLqEdj_YI94bveeS2a9tB30nukYGkXbAk3rzC5KUb1kNFYsw9izCA8bXlZzQpWZwWfV6FazjdAY3kHxLPUJ-5giF6J4jmABrNxDoqALVd17g0DUoUcAd-cUy7S_5zioYnrrPlOax7PlOzrRYvS9jf1JQYg51VC8soeWkGrTmL7KGwUnGNynbj78IqdRW8F2nRcKmAjBMk9GpYIeoEhGNq7JXZiviH7z2unobxIASuiHxLiGj4uNkRmeu2fNYcWH7D1fiXn2URWt7vsymQkOaTkE-RsGOtRx15SEr_nmimkBDp4csSo9V9q0kJwsqJIt5eRCaGt4NY8fvmivHXgEY04_oLcfknWQUzLKYefs7Jk1lZoZQ_-RNQPzk1sSet5bgisU4RzXaV_aAvfmndwpmy0q6BPiS5ypOgbzZDkTa-gNEIVRwV0c3G-db_pcbFING7QeJW0qgRzbHRHXdstFutZ6cNvXbaGN9qYNnLyP0yX2TimBA-w2CqWNJDTitPk-2zYxmxk0xOMKo_yVkoShprrkHpfT61dbZwRaH7-O8ZIAC0BiDSe_hZnYH1p6QuSxOO-f2Kh9g5CROnN7IO68L0nFN4xgRAcLCZH33o4_N0JmUfnCSpD4B8NSlEVUOEv4311go5StFnt4dWSelVuyEzUkBPEYFsDsSBzTB_ktZ0NCb56HnCGLXx9kFMxo2-5hNIUPek9IuCT-GNk4gm7dNt0_ay4e6y72MyDMcPsVjMX4t4IF2ja4s4FZMgIJg2TNMuvjnACikT_PCNQZLUsP3QOJ-pxWYH2XcPS-eiIDDMlBQwmKZJn9KbsYb7evjtqx7CM6lYU7prd5uwxOAcaukNE55PWaZvyNHGb50VJK0zGTOzbRFpik-0YAUzfWtBO8wp8duxFV3K24kxB7C4FKS-sPvqWBOVPgV9O39V_zH1RA9KW7oGkWrqTNK_2aPV3sfAJgX-IiPl53JpMUW_qLSUoVt99DKt6KjOg7wK9fLQvJ4rf6T6382XUcMb07oRd-5xoMVYkaq5ch_KGq2mtLAYcKHcbqXyTrSjLTOwpuuYe9xN7LKjX77a9LJcK5amShhtyCvV2jFvMFhoiVKYs2Gcj80V8y_3N9zfmG4iAzv1hXlsCB-XzCl6ilTqU8ncpyL8KIETl3QPwAoDusIOHNZPtTda5EZMWAYt2JtfSiH7IsvxtO4hRSe2PVkBmYq6jGEsdDUYyoMj_nlTCYh78bOZB0jBbhvOY55XWBziDaBnr9wzTNTmY6uGUORYG-NkdcUoDKaf37urpBX6EsBa43_wftS8K-uSLiG8bgGV9iImSPQj3KONcLYfvXXOi_0MjQ9x1KNBUyp2C_rLX-WBCEOZts8J5AJk06OOiuloY0kDoHF_o6BMUjr4VwK-we9co0MnWBBfULDwrIlKl7wzVXQ4bPWeEW_sBrai1cmlryN22mVOXnvfb-fij9fPQ2NhQ84rMVFHb_OCC0RFzZwVXrGcxNByBWbYWX_2oMhmbIchlJWBVjm_Dx1W5x2ZWcrm7mXRKCV5RPK8usndnUxQUgesXEdpCjjpoQm_F__zdlcBU3FxSX1m3XsPAL91AJPL-FBfVfXTuc7I1oGtP7ON95eCZgfiflVFHAQWbnFJN8xxdoFgweazbLkyjy6ZtSWWKzVkQTSPx49CtHljhbO6jnLpBGHVkvGFtdFOERw0-TmgsamX0JX78ljgoLCYzgBoD1itBOkgfkoaSp7KIU2G_2CqMjInqkurwlSHKS9wHFu3VUKbbMt8uujjgqwsywMt5T-wO7WdBI_RhO69bGLPc1xa0ymHVuv1_CG3Hv9xwelXEO3jUr1RD3QZTjZBEN0WXh59w-GwohGWYpP9rm90Nz5nffCYrFcU-wlRboZPgTA9ld4-YOxCfGdYxer97Df_knyKal_IQyiNKtad7orgCnjeLfDn9KG5W6-JtzNIDnFOXguM_RTSX5sMeGDYikQWTAZuSnqUjBDTlsucJ4P2BvSUM4hZw-9pJ9Bl1R3J-1o6y7BP-hBw5JFdcsMJtqOIdKdKjojtA8dcX83lFwQYNI5nBpJdjI28Kdoxi-jUMKiVPmOWvVCO-YelwJl-SJKKZIQQFEe68niGwfvjxUOQRH35gh-O32yj0uIIWJW9A_ZyNyJL91Ldc9ALpsHGuRxNzb6Y89LLWoYv-rNo25p9F1-1Uxz2Afla3mM7o_fmTfW-HeNn5HJBkgWgwVqspBmLx-Lpet_OhIvsXKYGufOii4dicJGaKSEJWv3Nvgs6B4R_GqzRGuzNZO1vB_0HYO373-64K7BfrBJ9l9xQ5NOi1OCBt7kVJHx6uspoyjzQU0e-yqlKHZIvSo1FjOYUkmgI7m_0gF6gqOWs0sCqu1YtevZ253kIQuYWvGE_Ddo5zyALvh5VJ9ZIiH0HmCwPzXzJ21bYjgDuqcxfISLlt4hBiavjihqvrpSmrFRNKMHTJEnjSotOPjpCaj73-LxpqqL5QyeTZp552HpTGAOCLG4B0I6HCXDj7XoxKW3sklOwbJxPJFXvl0aL_TchpuDiyoZt8ENcMZ7pmVkhvG0Duez-gI78rDmr5lr4iuiMxACgL3tsFj02VTuYZ3z1HX8SUzQsnxe-nzNwz9f3q7cbetALk1PJuDICxlrh5bnuk9dLYWAY2dpt2g7wNNU2aPVFNml6AFwY-9JKMJ7F51Lwkau80uhkYQ7UJBsJSJm9nbcSo_EPWL4Ddih2LSK3gBCn-ck8e4DgsdM8r1eulz37QFVPQQQwaz-SmWYLKD3P2WO5LRHF11ehUjXseE8Sj7u1xpfahDMh3u-HRuOmum_hN-U5vh_90IzvNALbyEBz5GWdABXlYLOlfve8QLkRZRbCUpC-hwYhjUB0scSJk5GaxWZCZJfLOCuJVH90n5k9lgyng8ZzISjenETaLHyNQ8azEl8i1ZQEKqJqccuwPqnEujnb_lByGllDtU5SszCt6m6gnSxTuV4NY44DqNmM4mBShmO3iL1s4C8ySF_1-ZxBIGydTz51jtC7kfmzPkl96e2HWYqsHrGtH8uDWdmnabGOZFXqdKfYudEVWL4l9FFti5O3heUoHdOpcqt6lFaJOuy6hLfxmO0XKb5CANI12jUhEiwhsKlrOE3kVvJIWHK17xwdijdT_z_3rQrYeC5SOLmm79nZl5ifXSNCaLenEaa2v4HFWoqEIScOxVN_ugNDgjQcUHuSNwKwQsAV3mwDl-bX6UBadECZc_Nn48WakQBvkyhPim42VC-MfiJH8046UttQR616z8o8aCqkaiCL_cWXMjIhVmf_U5iVkLQnlika-vpbzpeU-MqFSHlrEnzkjpM8HMnbMzdzzSESxm55RZqr4bUMJTo_18AeLze9z10imVoYGV0RGJGJ-BfIhJoTYl96favnR1y6zD9XqSun5zI6f9JlrI-tJTPFs6bW71cfCPu7ZH3z_ffhfzBLbf0usHQUr_WCW0vo8iUQnSzpLxldewX56cAyP3XiqzrHXixu_-FRJJQn_WUPYWZjIt96W1ZC8KwvOW1ZiIzP9PiFtsyaSn2q8HM4gM-fJbt9RogfnOXUb_nUinkUjHKXYIas3-QF9Brg7eSRNufLK7KwQZHi7gh0XTVxk58hcEGjnwJ-bLxfNLgfYSQ-j7kw6oWrLatRQ1rhFG7HuGIW6JEOVGvbne5YZFP7L8D2nROqBBxFrSEl2aP12TrKn9hPiEqzw_1o6y85wGJ6cB7QOx18mUF-Fz-W2qPhPnOExq3Pa-lSn47B_xObJDkUvs_mUm86q3EKcnIrsqxpXfsMuu3D3tLNAljvyHoeTQ--MqIAhLip3tVviQBXWSofFS17EMHxDk2cbArHNNAmqCPF4eiPkh0tlPzavcG5vtS_HtMQav5FZKUN_DGv2uAGyLZzk_FNnL-oHVDFL9n7dHIaVuAHaU_nHrSzD3AU9CwtGjWqx5LvhD2tdExpEKLCa6QCPhvK7swnhhihLRwAngFl1O5S8ZCrszdzWR691vpWNGLWTracXxIiwmiNn_Y2F9VPRqpwyVLsmG81JSKf7RjwsoxKhT6M0m1TVn4uCOzf0WUFJ2qzgwzA-IjlbKw6agJKkQ7xwZD3QrmzKkPQBvdmUkKvIAYiAVPrqcc16W2uYTvFaLsyM6UgDUolUNsRvh8qIk98A0zX4myXqWfyzIunDPdmpwYWVGpsjsswLNwO1nuV882TZkNNeO4biCG4_u12RTHsPa0TytX7LJNbVBbyN3zaTf6aaO_Bzmss5ws_zi83f84zsnIpDRXbW-Wn0aO4GZnF9tl36FLV78TlxLHCvjD_e-snjaTMUo_PiNOwAFaDjN-EtAX79pFXqQiQgNTNCsZVHM8SQKkXooM4Q8t4wsHC7h43npaQxtSWGHY4w_BmWGd_IRKUNNVArM1bAeywU4OxOLmDRUJG_jPoi4z8K0yQxUygx1hxpN5jfAxgRa2shJbig_Fw8f2Y_H09kkzytMNcIg88QNSNdQUNkCjrP-5HOKfDB2nwIeDz5VhCPoWpQzdZVrCa9Z-elCLjqEOBVrqb4BQabFyqMZ3PfMd6I-V2L-VkHbbfeCdWjs7AQ19t3UAisbSsgi--XUibU5IZVna-Zcp2SmHaf7bpsUfbiUbF1dbuO6FQwn3NFaYL4X7Ra4zO8Z7FVg-RmNQC8HOubyemUpRGn5KLsBG-_24mFj8IZPBI9G8gmE9pwP-xdw1Uv0zB_t2pQ2efXrDRXv3HYSycE5dV1egAKk3pYWqd0zNjfEc3iL8gfSIX-Xc7N-bwBBPxXjxgdqDlAiKRR8vfjtIYbLb8xZJim_4wIkXGcBjvbGHe-QMwYiJweA5iUWdDvN-G0eQ9qVxCPGVH-QLCMhagO38ipIzSOkrqkr6LBZ4OAiHWpeKdbuh-OYyHGRKskNJNEs-rYEKGcTPKkgJDfExa1UUs2HV51Co1WfihZKOflSpSSLNWsqyH0roFMzlEh-BNO7VWV9lDnNJKWxmuHgxt8veCLDf0B7KoiM59KXFbIjJPNAQErGpXoRaxE7VZK6SBwb26G-lG-bLze-l4K97hbUUvV0GZmdlNNy7HglbK6pt73bLAGLQfOEhP9JdOFsVsKYLdyKxXw303oG6WOBJlRxC-R77kvWrJqWc64ElAd-GYMzSkDVdFffo-mFI8f3ojORQ2SyqdCeSEniJP4VkHUZZk2Pe6ZYkkGVDpq1OqB3fU9BZ6AOSBYESKypbFasurmnGjQqZSLkkLvQsYAjr0k0RgCQj03eAwt5vt3FytmKMyQ3xkXkme0tAoUKgJq1QIakOXTR0A_ALJC_EKkEY63b6cuVCuIY0RDV3sMwr8GYjEN6dA_HEP0DWe2P8DQcTSKV53bpPxJV9vLKCWLFBwLcGLCFWvBqzT6Uiku_I9WG_lHklWBKiaupGGlcxFA5YKdj-zmnBp1TVD2RPfv7vbusq0OI1rH4T7ddgx1cLCy3kVZd239Bqp4x1hEAh8GeO9RqpzYyGcwK41fLkFW6mi7ai8s9L1yrDwT9KiS8Seoft97bgvn56rZ3jHJMGY65_qJsKcKV2vi2hmZ89TAFEmLN-iRRMDAfS_YYoPan9pZ5g6P5QzdVuI3PhGyff8axvIF82atgCdYO6SV75qM6ZOyyFAkaJuUymvp1_yUrwGPRwMHA6QYL9kQi1KB1MWNNPNWsr7DEeuF_kLTHSnT0uM2TuueeHIefyq3clvr8C4Ksd5DruGORS7n1iDLMWtfZqRLPdIQom71_OBAjSHZX060NIUv3UC-Qibq3rQ1zBdKxvbaTznBRE9DPSVZ8P-nzorl-e-p4kgYbqf654Hnu6BfGqV8ZJcePLipKBsKxva-3Nmanyijbt0qm_Jqg_souNexgl4BPC0BANaysOo2MZvBPTNpJxI9YWruoxzRvWvxHWNrTQNoFpepRgfUG0dhEMjjf6_hwI8wq3BePaoE2iHZY9a2DFG5psE_DLdo_6HUpW4DlPlOf8wz8nsItwTSg_whzD5grlnRd5VvlInT_sqYIeJ4Go0agfneNT-m52gtvpFsTfhixKCbDhO8Ot3wMu84X0oRxaqSnl3qiXWksCqmud7cSfJ93w97I5rVYHvMMLn31okFsx59SqW-LGsb3wz46NF_Cf9ulcr_qb3y55TTFN4_XE55sy31oEoY2tU0osPpAkN_-2oL46kGk2p7yhHStXXd5g_mopb8vl9MBW99284kJqZ5GjYpU3FRva5fgQiHAqMgiIb11niwCR1opz80WrFgKG70r-nh0MCAtgN_Utjd1zwCVqDe4N4e4kjeIllEC_xHzGFIo48dCodsywYtHJQBkpR-tMPY6wKE6NzHrjNJBs_a8A-me9zGxg2GmRnnsH4Hnm6gz525OnpK5X4efhh8dHVGhqdBM8gi-Ypiv5NhVrO6MtaJzHgJUCPm35vMnsTW-kCClgVUq_k5XaW2JxRye2bDOjt2F9VxOmTM02iLBhtLEhdkuwOff_BBMHpUggrgn3y9ngkx3AlgGu7Iegr3IjxtWnsOsissN8JP-c9q3wzIvCqFl0WDAaEw_ux1MCl955dvTyAG4JDB7mh--mDMU85L8MtVakohjwYZPskBG09hmbLd0r8IxgjoJK53I-JgXKFw6LYQ6ur6Mxzx88hESQTJBiIQocWMRdEfhMAV5KljZDtY7V0KMsQzBVOJThTBogpyw2FlNbvA3JHQIdPmSMu4tkrBNAMxsmFex65m-4EsWoIxQlpgTk-lDQum8PiVZCfZIC348N9cAkRhSZ97C8-docmNt1Wtpo9B1RnOaPtzfyqmUvY4WCwng-TX2PO1j2I1wDDTRsjRxPUt2EM62zwhNcuPhWU91fMl8AZ2LVge8SmdxGVHkfdCxZgc0M1kR__jWQNOhjQJxwdAVzkX2LtX7-1KL2RMMNlEr4zr4rv57-L5TpQc7Eu8Dw2Z_dqoxWbeY61RGMO0JUiYGXvMq2dhvGRiQJVcuXtZ60GWsNMCocQdmW3MskqN9vDLbVf8u3LqPuntsXPv4dEdCLIUsBMgUSEMIUQc_3I2rnMdzEmDcM3jrSA0yH0Qo1ueHrn4faSowHNQ09vMkTa1XewrI1Sf8tTm7uNSJRGdYUuzIHy33HJ_0Yx_keCoKv1fW7usrYvMCvs2zVNNadxo8KXLNtbMwexVOhKfUxopVV6fDe4WSg9nP0NEI_nQIFy6Qnsu5bf8cqx0VqjQHyXBjX_exgj6l2a-S-p_070KDj0Q8nKUpvhvCfdcY-jbr-j4EM5JgQhSHQV2omku6X6aqJBOOTKG7u6TkQ98_uFH8-9b3MHKfbzOoqoboHZYGraXgZSB8oJvz_Wd8IwZkQQKxoIQgjjpV2dgqkvEPEtHpZzgueu4Tzza46Dzi8eI_Me-HnAmxPKFz48eE8W6ju7-9nKc_1GWn-pvtgP0FrAOkzxNfTBZjRfs89ZJxGar8sGWYhc2CnMrFwO39Snpam4GN2RmS9E1UbRUaSo7Ib0BtJ-jty7F51hQ1qyHvYoFp8zY8q4ZxU0IlpeLUoRPnnT5c_qqVdON_ISx-pKaLM60FDmjfvOhZ0ns4-JEd3UTuwsxc9eEldIYBJWKIA5BzQgnEc4RJug53BHmQrZL6Nsqf0vkO3mNjLVIYsf7y-_X4fb54P5UtBD9ieWGFk6vzmabnYoSAnIVULrt38EiitKVVt6k_umptvPeuESnZE3K4H7n250zE12Mk01BQZ7-MfDaEnPpHXLGZxXc4BooPKc008dOsywUMwSUnbSs3AzStUCYdSGAohUiRZTTIZwSF1WqUuEfdVvs1NvI7Dbj_-bnrDQghQUojMBAOXJFd4UXXBs2N4FiRgkFToJ_UQSmIvwfeWB5i-703bPrlQ8nCMc2_nlbrwxj17zHFqsOcafBn6bMF8_PAEIkrPYtzjbitXEVnRDXftmc6X3kGUUhwmhG0UFEGU_eHTCdy1O7pGurxKY1VGQp3lF6knmnOX2zOkLyFsa7ChidgABlUFhGlZCtJle9plYNNBK9mUo4w2iAzHQ27S3XW1dwoipd7Q8hu5kx7kpkH6j7XIHHqwirtypP4WEmRsG9itcR75-Cd-2x0It7kNLskLruHJOm1tWuxbf-HfenTAk-HA5vOsX-P9hd2rtl-QjlrZT6vss25aA6WtIpZ_rwmtlUSs5OSdgG8YZ-r-w2pGiLdpSEMfTc8d-I9n7Wi7W-Fp2Z2B7qXCwS8LfyCjyCriOCJtUknkZTdi0kcLS0iJYeBOkQhaRcXRuHr8NGNxbN85_gpQS0jOr22XFgOmu8Rkeb1Wz1QHO0LSuxZBg4shqSTC3aIFeJH2VEBiWZzhYXSYUmApCe-7tsUhox0aa-ntN1ewRa1k-o3gDlp3En9_gGH_s4_7sfK6W_L1NIIyfHbWf20cDn3iazdlh3VFIZUNLQI4rkzRtJ9hDxmEpEpgbgsohpY5zn7YDPMK3WJREjk6ER2_xRDV3n84W6pzWkPuodURoYhmMS-Qgfnf1nuGW21vkjWC61TJdmtjs89v7hspZkBi6hiXiW7dQojHgBJM8yGb-5oJ8MGMZo_FE8ohFSbNfPBpnoicpUPobmJfKBkxvATstFw3zF3fAphoNqSk3WBCBe_dwjo_7ZAqMc9c7_92sfz0d6ZSxAeOIeaEFhQFVkjvw5POspATO3TIlve-EZGQ62CDs1CgaCVvrbR450RDtHkG58gwb6iRk0uDBSGvp2YhpVBYefII8Bju0jsKmhdSNSK-FjcrftgPEfGjPOruB8vAHUGZgtw_p8-6DPzrT1QVIvWZHeqqnhKQFjqaPeIVd5yYKrgQY1PHP7rtNaJ4oSNdva6EAwPliTUORlTEHuSFGOA9rpetEXjLUde6_7zZmERBXhHaT-BQW-wq_Mg5sepWTKaTuzOuKoy1_nVuXi1sD3V4tCWgW9V6J1O4a2ilxgSsipXXqlWGAswHX5YXweRI_2sXzC_gRTCSMdns4Rv1V-Cc7OoD4epWVUBRHqaUQAnBwpWe41OmszaZZ21UsiXSwEkBLcrhBFQ_ASOlIHhxxWDiU99Nl9Bqs7-WBPXXx5MTHS2xGHcWHy0PszPv63Sq0LbdQPkAoYZMskgCQICJIpNr6f7CVOVflpMuYbfR5eBg6yx4v9AgfcUOwIscTVI4Au0E35Se2IFkz3ddJVKPI3unCy8RXY1Fc3vYvNxYsGMjpHzoMO1FHqq7L7Of1-FtBP_Jy5MMCGuH3JPYtrGMF3n5GckELBw4Tl8woDIx4RXu-DE9AqnQ-beyget8aqjA5JGFKRae7lH1j8RusOaFog1keZEULzy-AX-PRLWCpaRj4wPPoCsvh9V1xrya1E7JgiQsGDvGWoyJMoYwOGXX60cp8mFP0ojXsbV33wrvbMXj-3FKjPBVdhxYht_SrGvQ0D4eBNq5BHKfqJAdYrdVLFVPYxEZRUBNqvz2oLzrIJJkiKXmTBYZy-8i7ZH8YmXLqhbzbZAADLK-rmYh3jumvj0eswGBL0EItK8dSGmM-5i5KXjvORFJrwQg7N--DOp5HOJsBE0b-sQACvogHGf_pJTZFmO3wmz4VmLoHxgXDZFfHF5TL1mwSFwu5bM4cqaZOXHy5X7a1TIkB1uqkKsoCM12kge5q7bn0sO-uGltmD3E2_KnLbiW-sbnjPlSTaSBHcQmi6XfV5t5Azr0X91g1fnLTaHCte-jAElcNIcL4bUvUrEBQ-GlnyRA0Ze_GRuODfJ5e7xCySSfa4Iq6Ls0X7wKitPtlAjH9GH1KN_q1kdCLy4-8dnbsVIDNfzc-RCAaYASVxCUSvN2oBgfsxJHaZ_7AgCKTcP0E-pS2HuBEVlPK68qVkKUO3aI_fm4gGQsTcgnltc25HqIAbZEnsKpkSOO-v2SnploAcgYqqgbhzUnuLR4jVITgNEpXpJKhnkeI4dR8nrwn_CrCynPDO0cLRQZ8LcwcUwZ1vqrqtHRU0VHKVqo9BBQuc_nLTEMMN8AjGNMMaXxAz1n7FngPwKKztlwmMP8sfQxDlVDxS_DLJxQUfXFXpBmAG0uCFwUxfm-0Ad_WZ1-yFJFXWtyxHPhKXW6jTSDGimsXANkc_T_SJTFjkRnG2VKlGnsWdF9EA5btiqnE4upU77m_5gfQSbhI98_BKB90PxNVcxq0MI85v1wMy7c87rAw04s_UEDk2tpeYYJZNnpY0v2D1CpzAd2Sdpv28Sh6Pp4IlyHd1LB36wV9FQ9N46N0oF0vypsXqAGe_hpVVITBDlRKjWryu9UACHP9QiY3dzMHQVvdBPqkmA8mf49-wsipibgVwzoKvWtn7RGgv5yL4vtycnmSnXFJT5oqBjr0VEUVNS8_H7lXzpRXUkwZhz8SSDW5sFQJ1R_7IXrDs_AtLVWIhYe2V5tO1d1yI5M1jCQakKGfNt6yZT3XewPEpAbroC2i-BI_UMurV6st6kjYZ5wmKQml8M8Hz90BCUuHaJn9T9Vx8RIk68uwUFiVVgXYZyKFtPMp8b_GngscCGD96AgTUJZrOx9gyjgDiLpYMlgYhmTj9RmgOfQOqlGVhqoz1TnFcsdY30jtC8x3DCBNyxN_i3f7AE2uagL568dqD6L5_Oqmgbu_Hgw4qdlz_zl_inCuO6nWa1dvah8oQWyfb7DJOuVphVGZ090f4kUAuStiO3D-Pq6OYVR0QFEx60-h-kVPpejXcPe4Y6Gt6gzfRWZWjBG9lpsiaRgMCtcmGIDnsP5pp2DfN6b33I6hzBI3QlR4EF8TxPWB1yrma2CY4nqyAPqUC9OmY_nL7mgoG-Sfl1yX-Ex16Cyoowq3bbpD_TGQdLhoIujujUZKIAf0m4wR7bstd36ANJqmH7ZKbZGS-ynJd6ndHryV9tgdN8Ubj_7oKAoO6PvbPK7DS9IhEam2U5BTryOuqfJCFEvyLZarLlbOdflEZAXcxfB0XGGuOWudnOpLMAuCDzl-_E5w9LLHBiE2OlDELKP1Bd79kgC3OH7EfurD31qzrGQMk0nLzsBLAHnCEvPx64c6aaneHG62Sxferr5_Ifz0zTZHgIoTE_syGz0IQRex3PjqPFGficMWqxZmzx8LdsAEn3sQpKxxVyvM3oE1pfK1h7YtAxdWfiKy7kwmAO84juIj_ejkl-uGiQv1Dnx5BgNLaRAstzqm4uN1nqGgp5abTAVHMia7FqechLC09-Trx1_fugv5Nf09CAMawc9S-FUakrNnwXwL95Pg8ausv9vEyvdOKiltqEZ7QQPO0DLbqxXte1VZ7YVwyxvy5UHdatFnpMFZszmLfmebB_FR1SiuSNs8yZk1ftmbAAEySkJR_OWFVNYM_4iJy1akEtAaD9WvKvah6AQykllupmky4byW1uNFNta2qsJiOrXKbxLEvbEIYQEv8OC-1jVP_HmkoEEP30MHvbnvVRk39A_b8AdGON6BVcmF0oYlgAKKN9RY4DcpamYtkxPut0EHFlavkQZya1xV40O0puWDDJQkLiimnHsHPapSOV0s3YXEz1N2V1HHNFXkwYdX9LeTVW-VFNWwI2Ro5JxtnYX6po03BndCXfe_QmWRARIkcAmjPUhNUjXuq3IB71FX9be05SV4Up6W_fDixDn9waaJMSsUUCtHCfR2IjTYd4lYvIQxX-CFceZzINVm-cr3V64O5D_Yh2Nj3xhmRVGbn3PyMoD3RknhrXCIf3NmMCh0oblaNQkwZj3sQaIsSjKH7xMzP-jFEeI7LHdQtT5r2bDXU_gpjNH9JnEgboc_DGAVSiQObljMiOSwYTV2hLJoBBYcOm-13mWi7YivqfpwHxBeYZWlL-v8j65u_FV6sbC62SD3dZvhvP6r2VBDz__snhQQa9s6KdfMmJKTrgxfCgqMNKSW5cp27_R-aUGMI_R9FVmxfPaTkuQHJaGn4bCa0WaDJEubXfv1kOmrmqbQ-66Xbr6P8lWaNAWpuf-df0Aoj-7R5VVqenb9IB7FRS2i7nimuwufrcz57x-OFKQCa_5xHA8zsP2AenW10nqCRgc_pDsB6_X42HYMCadeehHwmfWacOGPcyecntwr2v1To1mjznPnKLi9KIRdjcA7rccTcSNWO2mD0K4HNr6ao4TOn2C6dzBZJSjAUKumErVDjDjMjdu8zyFewX6QRMvWn6YU_rQbTuqvdb1K2o_ypqQZ03nv2vMqtA5p5Fy6sws5sUYQGkg8qgFZhzkWeh5DXXP32D1C31hO5Pd7zEfhJX8D7tLo8qYYEfV3qnftyghzZ4n0on8J51h85kDW7LK7iXkGz5yYgf6OHrSmlH1QGxLuGIqydnyr4GDFyFVR0ikmoulW1aD_JZ329cW4bnd86XtmmgTD7odoCKTuL-OAOI870-XxEwcAR_ZyBllVYkHJAyYrgCpSWJI_cYdMpcsUshHc6ZUl2dL_pw6mMz071LeVWzL47iOgcb9cJHLGLQeGC8XIO0wF_3nMy1ksvACq-npt8zuiBu31yNZ4OayLR09hHJ5CONeAJUT96_gWTsWmvoA34cHPILJwy39cfvn-1R_C_m65Qz2EHGDyJdL68m3IaOCX35Lkn2wJi62In5juQqizK1A8O7Wr3LzT2Xmse0cJIDu0AgnJ-hP5XGwnTSx-9YwBpkh4cq9aUf91AlW-HAMzdzBwcOrzv8mkXLK7xaLyfN2xVCi8E7Nlwu5xK9sEMl2GplaW3H3cxXidYklCVOD1OERTLwPhpm-OGSkKpDUnnPEZsWYHbFONmoMiW7Bbp1EQVhj09yzMeck8TuJ91seD1myok8RMja7-QTK7TJLf-d_KLJBMxm9umVoTBrSnwIJrpzKsm6bU4zZdWyZvtsTSL4sTBQm_5qnJ5gOqzbq6UuaasQX7lbYQ2BxBccFfGfMajoE_35awgu0r7oc4CDyCm4IlPktRVPFEgVQ3gE2UeeRmW-BfqcR3OdLJNzmtKU7SpT9JprgFyNdSH3Y34ECravnQr5k-lUU19N3laYba9o-Q2lDa7EtyXDhSAvGvH7AfuvW4PSnfxX8Qnf_Rv1kUBbUKQx70NaciacIbO3avLkpdJDxyzoRjO5B4QbKyKyKXkqb70_XsowzvEq8_qfBkBBMLGvVPCXIjU-NVXHxtxn2Rt0jgNtZwOBOTfsw9G02I8myyUQPaekhctzJ9sBKGYSZCjYPF-g1tS7MMXGiCCMJXZVJfzGhdrL1UWdHq3XpualXc10cGBctVYupNKK2IX6rNvS1Zh-htMDBFh7GcgwDhzPiBwDx1XDv5u0cbs9fhlo2LVg8QDzgm3cDMd6wPWGhwgRb77wrEX3EXWNdWAyNO380oHhfhbbPvAVpMSUhr3yDQkTcTp27jKzRQjb6INTe0IqdTh0zO1eWLmqmJB2-YVb1zCKnIw8ImchFepsbgFZrcUDLgk2A_NPwoytaXQJt1Z96KIE1bAqndQbFnkuQtKJ7xxSg-_-PJpLyQyRxZy9fsjwLTgcvhWzIeeqbGGocJf95zqsI5z9YpLjNYoDFBQMRJJEayPXyGj6y2by_bNiyzLWVdROnOaymyzplIbRQ7zb6ouv59E9WC7H4eYwD8CvJgnLMkfQVBRDMcpZTfB_xo5miiXoKsE70pPWJZCXGJclyzxEz8HR6BWf5kVyMa85czU9slUsmeK1Hdb6yy3tscLpFwQEvUNXDIfJGQBLm1zsbx8w-FbM5EB14JUUQVvMq3PxIgZdRC4FSFdaj_waE8EnMDg1jyLKbc_K1PqFFLIea4kINa2NR_Oe2oTiMTkBg6TJP03uFsCAE8XUK_sgueixW3HkVss43IebUPrxho8mKo49MQEQdG7JqsyjuAlx2DarVWres81rXYJRiyd_d9sGzVUAEWlXQsVFWZq8MGHRGDf53tc-XXERQw8MnVFiLY4Cx_pbBSYj06rewQ-ysCTKTumhsSxxAWy33pwMDtWRD0d9Sz_dLyzu_MIRYzV6Q9zLoCJyCmfemZoOTPSpfvJNb8MYuJJcJ8_8MH-TeSLJKnzOi5UElTh2wnonnzxmeeum1AlUTxbLWgrDpoaV94GHzu4GXwhQOXl3_Csp915RFafWZkT29Ys6qP5NDBZ7xcM57A5XH4b9F1pxEj6UAUZ1Pk2asReb_5654kGTKkLJqKhKWJ-qoD_NkdcfJCSd-5n6oxmib4tVlJOna9EXQ3GqIO_H7g7mKZwTeSaJ_ZgytxRUuaeK10cwgOT2OFx0Y_pmL69OTUhLzDuV-c-EvZZ6P1DWtcK_fNPw7y-raQzT2YsNS8nQo6uDNSBKyLsmBqMzn1L0HvwJw2ZuwX4G9OaUExTkTZpQDVuHp0IvgtjFMqthXmG1Q_EyNHq0H1sNirehP7feI2t63lFswRM0XXrWQu3P775STWNYpSO0qALZPKIQJcOzRbuIh0raC0IPn6M4cXj1SEZH9o_qccOenyOQDc42qVze-XbxViVBJ78FnX8iiqVUctpKKeuOfM_N7rUe5TostMagfaSS6GQrszUuVXfknDcMsNZFvNx9OVR0em_IwK2UsQ4hNnoMgzNTMPlR2wv0fT23nQvXj7bZtHwrgzI2mPplW3PwYm3PwO5kGrhudk1mDDvU1guDFQuvov6C6pLveWOlq0XX0Bcm6lrudyWRecwcqSeTxKdg70ZKfYWd0jpeb4PuGQZEVn__l_u8w6_Ji0uZk0M4rEWrsxREeZVD3qOIkWKb6u8LE-JA2xhCqt1pIgWRz_6122Sq33vTmkTC7yzMeREK8DT8nlWjM9qKeKTZeOamt8R62ETxframKdrHBQPLlc_qQCn6Vz6nj-3XuW6zYrOxEjrAK-tt8lXg2Ek1nnZL0DgXextQpYy_uMBe34W3Kl2OqH3i-emyQC4WgStjWiYcVtumSDvBRhuK5LisJREyrxNmAn_XPh4gyN7hztm9J2oDsIL4lQAF0THfPdIZ3KqQ1rEyXfuasIDKV9aXGS-on5hc3eBlbxMIzcCbrPug9vvYZrzk7oCpt1BuYjijtN3uJtBB9FRnrOZDlAwX0OjADayMxiY9Tpmzc5aq6G3RAIk9veGn-lQ8JpqRqACwXTcBqRW7xD19Z98YU4_7LQ22rioRXD6NBPrILPSqtT5_18OxkFbmtX5OXhZkFG7XxrV47CHmaPbqs76UmEqVjhRqc9OdVoTGtxG-xhXwpftomK71sC3PSz905Tpjw8oJogaOwZzIZYVE-lyNc_J7xbMwg-CV2Jnnh52djaLQuEzvqXV03XhcnlEySdEtK4D9mprrETobB4clkCkNrxZK4sBLO4AkmngdJxqisY5VXqquVIONvOMNtwZHRkRv8mlXCz9P8Z6jVmh36A0gqKIQrVHN0bQS9tZtE8pOaMCexDvBGBpFlZKk51KikoF61qkABb1bG8hfWYptlxRECfZ93aWV8_8ayGXCQ0iCk4QY66UrAJqCS1-Jq0IE2lmnmtaZn5yy28hmAjv0OpLGsEgfz2Pa6lEzAilfT7GM6OEEyfXzxJ2M_2OVP11xOtW8q81Ixms31SvrE2V_aYD5gx0Fxwj5qncoa00fOzTYfYFoB7QGjSmnvEOnzbe1-FcvH3oGg9t2fXAV5HqTGlgeQRqFJc8JkQOQTPrCVBWJqsLMgBCDpzehEbC6O5oOzy2CqlVq4xo_rp1Z7AvFuEA8OzDK41ea6udN22l1y-Kr4JquGYFAgAu7P6xMrWjHNfcOUusYh_CSaP3pJlrgOs8tDh6juZAokJMFATMddDmNYgFBQVAJjoPU5J-MXHdcT7-seeNULZSKhjTSbwUTsoyEFSWQQVSEvcw9pDsoiqUT2bN82yM0WFdOfbSQoWHtH10hKqV98L5b7hakCC_TOBzCF_ID4ERY4ALSUzoSg2-ohMzb0QjHnYx3WEmVwqS0CcSNaVQRFYyGpf6LfZ2uwdVLEA3GScBPtj9AB8E3OAxGXVwvjocekx-_97UlXQ7iOx2MmUXcVEkSMMx0XIC4k2e5GrnuUkbHSNongCQDqRIkaMZQc4J5hBExufosUsarDEYzGU6Kg-jNqhzMWm1Ux3-jWTVSt0f-AlaJg_jOmOuhtteeqaFmEMuCFaHKWhqJdihfC66CcwkoTdl3jUa9L5InYC8OL5yAgVTOHddlWE2L7pCR65BEos47PGQdU0iAPqQgSngyVLh5GJDLnDdhB6FVzZuJR6fUQp9hY_vJkZoHGAdvl0IUj97qtLoRDw7DJk7uunK6o09E1LgwjcP8g9rOvPFUmciukOTBZFoJKsP6-y4UEqJlxqG2MrOaqEP9zTOz9D3guLcghJBd93bcYGim7hEiMdJam3WN2DIoAJfvgVsVYWDsqxLOVpbiB3p3_RqxYuv34_0u4goGM7-UrbLsF7Al_klgZ4fpaf1Gl6gR5Ov16wifajXFnMGVZivQpT1G8oN2lA6K46PQBWL2uWRkd4MOf05hhSdGKzhjcmd2ysW5nQ_-cUXPFdQVxD0QmlbNJZFyynYEG8WYXKC13t0bRAlG0HXbRBL8LwXKPWDIKWQH2JnjZqw2ZRHk3Wz-0cjyOjIwDIQ5dPUZFD80HhQS5Xnm16KzCRjzmK4St3wMgwKnm_xNupOJoXV51VBhItn3wGOrGvfQxJjBhkGKN3FA171dV4nUyU1dnk7Ky-YVTV--q2AmOzohh2eIHybecYowURTh3ArsfUW1PBxVqnTQslIJUFjKOSKx2ArDdgflW4ZFh1lKMUOMMYgfqhNkPSVqxhzz5EsykA9KDWFG78GbRsiRq4YsMryJP1ZWm8F_vyniAVrsd4_WCo-fvKR0Ee6nDIRqF3kju2teglDlIZW_yNnQR9wQMIuKpMR4M_lgXwWNGqOOi2IEW_OGbkOAvjCpuCzXsvlmqSLpk9M4dCInUX9IjtmI10i3OsfDWbheBVPfYtY_yAwz49SmI_JBZg-pyKv_OwzUk6vLU8h6lH06Z83E9rvhFnUYNAuqg1UHvBEfmyTVSC5MdPJ6cQ84RUBpULr9UIXjpgsoSi0iP_Nz9cm5aaqJhzTrPoDNwhM8BPx5PzdTl_AlED1J01-3DD-LrMG4e7qLqD0D2psk0GPU29MWjqFJsgRTFwyMEjG7qs-8Inpv-M0zYUsbmG9TXWdnf6Z3LVNX5gB_Ocm3aUJPCiKArkCcRvKqEGweG-S1QEleBtofid7Yixo_HuRvbOeDfUvw8EWx1jD7-vIOMzACETDz3UVp2UfPD4xME4HtcRccUeWwaZ6lomLuVKKjCY3ly87z4AklOzwXp_ae9hDp2C1u20m8tL7AVQzOOuIyZsNNzaweDHp7EM6ew9qQ-Nc5pTFPl5fwRKu7lUix7BEOxuQLNGF12yyf0eGUATab6aJJCAo68G81jBX5Xeu_LqoenhmNUEJAY41H50bW-zI8FuzA9mAC-Is6o7aWI9piYxNxKGs5Bo1vMWKf5oE1Vo-BdpZdoV2Vk4X86ZcLQEDBDNypXkmBZpPeaS_RgSNJVed0ke2gy4_EpJDdX4BC5Mkm6wAMPAgYHSQg3ndiEQkWehKRUYLA5uWBwwSuVnz81oCU9RMmSe5Lr90LdlY9Jzwsj9SIvSupmn5BJIWCkLEof4_6oOYSfZe9EEdCuCI8SrPN0_2mgo-a2AWJs6xBHERLDBoigfJZnCxwBVhSTgH10ULO6ZJb8gs-RO-2o-y7dgpuvHbf3YaaiP6A8VhZj_2xB2Wqtlb5G-hDGMbfjOXP-NuD6bvwojfMb-_COfoYnsqc4fXruZ4G3w7vg6as58bz7EUMpktsT_hFqYGg3g_APBFAYxx4lSyaw1AEEQq2zTWwoFYgz7ntmHcvlCDKECaZhFcXtdWEYaMjjRxia707Y_HvlRkSiFiaGPJscaiPNWd76IZ9n-Yc040ETw1_9XzzHarc2DPy682Ubhl09mTSzfnTkaZiwwotWhoopWafliZYkxqTxUjGMJ7tzpAORXyKVCV6V62Gpa0OUzyBdUbsbh7f_hslVymrVHTDfrbViwBpHQxLI45Bjw9g_ypX4PycQqrs1GFnuBB1s7_MdvgRRx-FljVc28BEM74yQboEk0w_JmCMiCNQi2VWbmyKiDpIDR2YC7GsQKGUvSKKD6sjUdhMtlc1IFV4k94EyAAonguX1qyumXJ1K-czcVIglBjwcu8Y-23aGg1i7XAp9gzNlcYn46Lk1TpgoEe8VmXVasq6qvn4vI2sIDEFXZ2f1dYjBbyTJjEpL9mwKXWiiCxQsdL4_v-kImlBYnDi47ZlK3Oz1n2yNrbbS0cE2fG-N0gMBwhz3W_kG8D5Dh7P8bEQ_et7igEOrWSAsUnjZUscHZ2Fn45sAMm74JLse9QwWI1iZOaiXLYfjCKj42bfzT8IWBchbIcBwFmWDhcuIZTCjypk6Vb4tg7nFPKZSls09EATtT-qaKQxwQqmtJCtEyniOA5tBva1LvO22J_MFeej9Eiloh5CwNMow9BNWxrIZOZrQ5g7GiIHQh2DeTNd6D2ilFNVUEjKsHoGelHfPLk9eUGvxzISThoqpwjvG5urRKsIoL0mLnlCWxpbJrmp7l-42bWuxwR3H_-si9Qmzh45X1vs7UpWSiN44kADZ3e8DFkhrGQZhbqSyWrsZpdpLEkgHu_wNY_mB1D0f7HMhFwJnsH8rloz0D5KyeErJAk_CJbdITH2b7DtkaXdNvlfHduU7LDlX8xcNn7G8MtxP_Mb1kZhuWKRgRb5DDH_6ZgbNDFrQr6DTF8SBgA9SPvYbUy7V0EY5YP-Io1wsAT9rmX9fg_W8dmmxeNZXa1q1b5mdXPc-2Qy4Ol9G0oLgRz2kV7w0G3dvObhAEjJxHTewZXYOCUELhgePq8zAqv28txfgnhyfxUiRPr-mJEWiI0V3k1AefIjl0dArXN60kj5xPpIKvdiz_irt6F7xbFrHqTFk8ZrQ-gL__R4A29nPvCs8qEqAIuvZqznFQ-P4ybUcjdvC54T8OKkloALQ9cxVCfZ5pHRFnAJ9rxzllz1O7z5YkYZ3GNxLgLtDpzp6bpy4rZJcPb0MWer-yzCZCLlGSDU-id5y7aOv5IIDQ8InntoCLimMPR6C2wrkeSRF7xQSyQjnAP0hoz2UwkYkgvVDhIIRbrx3Sj-4T3DcoRnVb0z3xkyF6FPbP4-vAAIyqpwCUDyc2Fx2ZwHN1_0QR6FFzH_wLiluu1eWZNBb_k-8m1TxPXrXCiiBj-TloB9C_LvkomR_WdnBIKTY6PpaSMJMCxASUaUNFt4AV4Jk2xVXCdvYBxLudykz4Jt6828JxJ3cPUMZG-xacm5DIIhozHF_85InmkqGy7l3U0kpI7UZPTJeAKxak8GubqDDdRMMxSSmtmLKG7Bha1ISL4y24U0cvWnpZ5_peLgRGLrv7OCq2UjlnzQPoGWq5FpeNSqQfEf7x_vOvUH4nOh5H-oVZ9Ew6s_VDdVh8rZDtM08c_2aWh-ZRPqymUPhS3D0uJph1a6BmECE102UwJv5NkeYBDLTfJKtkFDeY-oASUiH0OQMqCSFlmzaKte5UAJdGXwNGi0iBoFjieDJ2No76xznpT0rxLH9dJwET-42O6bL2mBsf08QCF7KNeY_2ZG9cGnJqbFO8FvosLEEUZjnQL04RbcrcI33L11VewnWoh0Gkg95ixhlmTtOl8_0fagFAF6I9JBK3iacXJQnUr9ip5AoX9duKUjIXjTX98bQxrV5-SN0pPOs_9tzCRJPAU8rck-LnmjVByIHasMc10vc5zaX67CCrqm2saayHWa_LfFKVoHPxwWrvDHAvsHg-5KcapgtiWjvaIAyJiDtbcYGFtcRcc4nuoJIttHC2NK4cBG63EmhxnrZ7QuT8Grmjsyxazgnz7OXHq61zPEBr2PypF8zd09YDEGIEGS-377psGaYXMHjNDezCQlVKzy04Brw9uR33X4NAG-rJrZxkMzLO6uxPsgkvUwnFY_JhEIi201-KUZfx_GNQoO3Mp3MpbhRqQP0zg62UuZYF0k-obJoC-xxGmnsbMUuOepZZTeWnG8sjEJGZkHUun62VWHQOx_mVHtBM8HXDbn1UCNYFezFriiPVpHV9iDa0vk1VMBLUpc_bOrVDoaOm3qhP2qv4c7AzdZtS8Gv2yszw0JEWmlz_FJtExvg0C5lCyNnz3e4Fmj3quiktS_xfEvjU6Ra4acw7333UgBBf0llCN0UHKhQRotrJgdbG0upoXEQ94dPwojCBWfXnurJBlxD9fv98xvPX2dp3DWiCmAlhXzYyafAwbRkM27UL26iQM2eJf9LqWSI8NsEbZSOaRo1CO5Zqd2BqBMjWDGbQ9qRSzJ1Xzvpg1t-KYAKQUhbba_-ouXEfY2mj4m7uMonnIBb5Abjltt1qOyU21NuVEp4cUyqQ9M7bjO0Etpo7l5lpnSmt4qfewCO1-mqh-OX1-wDU6IvUpb2SlP1HxrCZGf_i5hVHIeIGalFs9ZtBhEZioL9XsjNRdzeGkSc1EAMm2I9oKxFCuQ0vOvu5KrNP7OrvXacn9QCZTt66iTDS0ABvaUQAyuvbtyj_Bfwst5CmLrl6BCQFtmreQQqCJmgapgWs7BeTuXz8zLmz8CfsMkbE5HFNFA4BQwxf1mSRocy_Bteuk63MqhJKJjcbyVWvO889dWM-gxUMZEKX137IAL0chBXkhlnOj4Z5Lur2PhIc9mq7eTp")}`;
        await callGenericPopup(popupHtml, 2, null, {
            title: `${__xT("clRDhHgQ8mQd_jqzHAaBKyst")}${themeNames.length}${__xT("R6gBkEkc")}`,
            okButton: __xT("j9-e2Z82FR8cmb"),
            cancelButton: __xT("g6NIXp"),
            onOpen: (popup) => {
                const container = popup.dlg.querySelector('#tm-batch-rename-dialog');
                if (!container)
                    return;
                let activeTab = 'prefix';
                const tabs = container.querySelectorAll('.tm-rename-tab');
                const panels = container.querySelectorAll('.tm-rename-panel');
                tabs.forEach(tab => {
                    tab.addEventListener('click', () => {
                        tabs.forEach(t => t.classList.remove('active'));
                        tab.classList.add('active');
                        activeTab = tab.dataset.tab;
                        panels.forEach(p => {
                            p.style.display = p.dataset.panel === activeTab ? 'flex' : 'none';
                        });
                        updatePreview();
                    });
                });
                const phraseRadios = container.querySelectorAll('input[name="tm-phrase-action"]');
                const replaceInput = container.querySelector('#tm-rename-replace-phrase');
                phraseRadios.forEach(radio => {
                    radio.addEventListener('change', () => {
                        if (replaceInput) {
                            replaceInput.style.display = radio.value === 'replace' ? 'block' : 'none';
                        }
                        updatePreview();
                    });
                });
                container.querySelectorAll('input').forEach(input => {
                    input.addEventListener('input', updatePreview);
                    input.addEventListener('change', updatePreview);
                });
                function getRenameLogic() {
                    if (activeTab === 'prefix') {
                        const action = container.querySelector('input[name="tm-prefix-action"]:checked')?.value || 'add';
                        const prefix = container.querySelector('#tm-rename-prefix-input').value;
                        if (!prefix)
                            return (name) => name;
                        if (action === 'add')
                            return (name) => sanitizeThemeName(prefix + name);
                        if (action === 'remove')
                            return (name) => sanitizeThemeName(name.startsWith(prefix) ? name.slice(prefix.length) : name);
                    }
                    else if (activeTab === 'suffix') {
                        const action = container.querySelector('input[name="tm-suffix-action"]:checked')?.value || 'add';
                        const suffix = container.querySelector('#tm-rename-suffix-input').value;
                        if (!suffix)
                            return (name) => name;
                        if (action === 'add')
                            return (name) => sanitizeThemeName(name + suffix);
                        if (action === 'remove')
                            return (name) => sanitizeThemeName(name.endsWith(suffix) ? name.slice(0, name.length - suffix.length) : name);
                    }
                    else if (activeTab === 'phrase') {
                        const action = container.querySelector('input[name="tm-phrase-action"]:checked')?.value || 'delete';
                        const findPhrase = container.querySelector('#tm-rename-find-phrase').value;
                        const replacePhrase = action === 'replace' ? container.querySelector('#tm-rename-replace-phrase').value : '';
                        if (!findPhrase)
                            return (name) => name;
                        return (name) => sanitizeThemeName(name.split(findPhrase).join(replacePhrase));
                    }
                    else if (activeTab === 'combo') {
                        const addPrefix = container.querySelector('#tm-combo-add-prefix').value;
                        const delPrefix = container.querySelector('#tm-combo-del-prefix').value;
                        const addSuffix = container.querySelector('#tm-combo-add-suffix').value;
                        const delSuffix = container.querySelector('#tm-combo-del-suffix').value;
                        const findPhrase = container.querySelector('#tm-combo-find-phrase').value;
                        const replacePhrase = container.querySelector('#tm-combo-replace-phrase').value || '';
                        return function (name) {
                            let res = name;
                            if (delPrefix && res.startsWith(delPrefix))
                                res = res.slice(delPrefix.length);
                            if (addPrefix)
                                res = addPrefix + res;
                            if (findPhrase)
                                res = res.split(findPhrase).join(replacePhrase);
                            if (delSuffix && res.endsWith(delSuffix))
                                res = res.slice(0, res.length - delSuffix.length);
                            if (addSuffix)
                                res = res + addSuffix;
                            return sanitizeThemeName(res);
                        };
                    }
                    return (name) => name;
                }
                function updatePreview() {
                    const logic = getRenameLogic();
                    const previewContainer = container.querySelector('#tm-rename-preview-list');
                    const countLabel = container.querySelector('#tm-preview-count-label');
                    if (!previewContainer)
                        return;
                    let changedCount = 0;
                    let html = '';
                    themeNames.forEach((oldName) => {
                        const newName = logic(oldName);
                        const isChanged = oldName !== newName;
                        if (isChanged)
                            changedCount++;
                        let statusClass = isChanged ? 'color:#4caf50;' : 'opacity:0.6;';
                        let changeSymbol = isChanged ? '<i class="fa-solid fa-arrow-right" style="margin:0 4px; font-size:10px;"></i>' : __xT("lL88zKKwSdyqLb");
                        let newDisplay = escapeHtml(newName);
                        if (!newName.trim()) {
                            newDisplay = __xT("3oHAKBORbLAQtWDtTn3UeY2XbXXjlzZ1KXVRuuv2hkdmsEv3pAXWM7XGHqSKWEvqFi4GafGP0WVeG7krICyIL82_nyljemROpFWkWCGaYV2YABZX2SWs0D-54gm");
                        }
                        html += `
                            <div style="display:flex; align-items:center; justify-content:space-between; padding:2px 0; border-bottom:1px dashed rgba(255,255,255,0.05);">
                                <span style="opacity:0.8; word-break:break-all;">${escapeHtml(oldName)}</span>
                                <span style="${statusClass} font-weight:bold; white-space:nowrap; margin-left:8px;">${changeSymbol} ${newDisplay}</span>
                            </div>
                        `;
                    });
                    previewContainer.innerHTML = html || __xT("UVC4y_BK9yF4iyBp0clnwuOhTKN_DN2KBgzDL1yOdKU-qDlFCF8SXoAvbBNU9gUGsgY9UuajibKdb4dGt-hUKK7g8lH8AcidcMe9qb");
                    if (countLabel) {
                        countLabel.textContent = `${__xT("Vgsc3a")}${themeNames.length}${__xT("-w4MI1mA7TJRhux2")}${changedCount}${__xT("IaqYz8NiMjLkkZXn9Su")}`;
                    }
                }
                updatePreview();
                const okBtn = popup.dlg.querySelector('.popup-button-ok');
                if (okBtn) {
                    okBtn.addEventListener('click', async () => {
                        const logic = getRenameLogic();
                        let hasChanges = false;
                        let hasEmpty = false;
                        for (const name of themeNames) {
                            const newName = logic(name);
                            if (!newName.trim()) {
                                hasEmpty = true;
                            }
                            if (newName !== name) {
                                hasChanges = true;
                            }
                        }
                        if (hasEmpty) {
                            toastr.error(__xT("iXVOzCtq08vuYLNAdHZ8sutSD-u0mlop3_qRREklqrp9yK6y8_E4qb"));
                            return;
                        }
                        if (!hasChanges) {
                            toastr.info(__xT("IxYErZxm4hbrWsXIQ7AHzECDogdx_yYQU6D1Qbks"));
                            return;
                        }
                        await performBatchRename(logic, themeNames);
                    });
                }
            }
        });
    }
    return {
        performBatchRename,
        openBatchRenamePopup
    };
}
