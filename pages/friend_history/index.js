Page({
  data: {
    userInfo: null,
    historyList: [],
    activeTab: 'all',
    loading: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo });
      this.loadHistory();
    }
  },

  onShow() {
    this.loadHistory();
  },

  loadHistory() {
    const userId = this.data.userInfo._id;
    if (!userId) return;

    this.setData({ loading: true });

    wx.cloud.callFunction({
      name: 'friend-history',
      data: { userId },
      success: (res) => {
        if (res.result && res.result.success) {
          this.setData({
            historyList: res.result.data,
            loading: false
          });
        } else {
          this.setData({ loading: false });
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('获取历史记录失败', err);
        this.setData({ loading: false });
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
  },

  getFilteredList() {
    const { historyList, activeTab } = this.data;
    if (activeTab === 'all') {
      return historyList;
    } else if (activeTab === 'sent') {
      return historyList.filter(item => item.type === 'sent');
    } else if (activeTab === 'received') {
      return historyList.filter(item => item.type === 'received');
    }
    return historyList;
  },

  editRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id, reason } = request;

    wx.showModal({
      title: '修改申请理由',
      content: '请输入新的申请理由',
      editable: true,
      placeholderText: reason,
      success: (res) => {
        if (res.confirm && res.content.trim() !== '') {
          this.updateRequestReason(_id, res.content.trim());
        }
      }
    });
  },

  updateRequestReason(requestId, newReason) {
    wx.cloud.callFunction({
      name: 'update-request',
      data: {
        requestId: requestId,
        reason: newReason
      },
      success: (res) => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '修改成功', icon: 'success' });
          this.loadHistory();
        } else {
          wx.showToast({ title: res.result.message || '修改失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('修改申请失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  acceptRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, avatarUrl, nickName } = request;
    const self = this.data.userInfo;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: true,
        userId: self._id,
        friendId: requesterId,
        userInfo: {
          nickName: self.nickName,
          avatarUrl: self.avatarUrl
        },
        friendInfo: {
          nickName,
          avatarUrl
        }
      },
      success: res => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '已通过', icon: 'success' });
          this.loadHistory();
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('操作失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  rejectRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId } = request;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: false
      },
      success: res => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '已拒绝', icon: 'none' });
          this.loadHistory();
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('操作失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  }
});
